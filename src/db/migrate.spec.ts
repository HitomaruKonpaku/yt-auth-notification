import BetterSqlite3 from 'better-sqlite3';
import { migrateNotificationChannel, migrateNotificationMessage, unwrapMessage } from './migrate';

describe('unwrapMessage', () => {
  it('reads the old JSON shape', () => {
    expect(unwrapMessage('{"text":"Hello","rtl":false}')).toBe('Hello');
  });

  it('keeps a plain string', () => {
    expect(unwrapMessage('Hello')).toBe('Hello');
  });

  it('handles an empty value', () => {
    expect(unwrapMessage('')).toBe('');
  });

  it('handles a missing text key', () => {
    expect(unwrapMessage('{"rtl":false}')).toBe('{"rtl":false}');
  });

  it('handles non-object JSON', () => {
    expect(unwrapMessage('42')).toBe('42');
  });

  it('leaves a JSON object without rtl alone', () => {
    expect(unwrapMessage('{"text":"x"}')).toBe('{"text":"x"}');
  });

  it('leaves a non-string text alone', () => {
    expect(unwrapMessage('{"text":42,"rtl":false}')).toBe('{"text":42,"rtl":false}');
  });
});

describe('migrateNotificationMessage', () => {
  const cols = (db: BetterSqlite3.Database) =>
    db.pragma('table_info(notification)') as { name: string }[];

  it('renames short_message and unwraps the stored JSON', () => {
    const db = new BetterSqlite3(':memory:');
    db.exec('CREATE TABLE notification (id TEXT PRIMARY KEY, short_message TEXT NOT NULL)');
    db.prepare('INSERT INTO notification (id, short_message) VALUES (?, ?)')
      .run('a', '{"text":"Hello","rtl":false}');

    migrateNotificationMessage(db, cols(db));

    const names = cols(db).map(c => c.name);
    expect(names).toContain('message');
    expect(names).not.toContain('short_message');
    expect(db.prepare('SELECT message FROM notification WHERE id = ?').get('a')).toEqual({ message: 'Hello' });
    db.close();
  });

  it('leaves a message column alone', () => {
    const db = new BetterSqlite3(':memory:');
    db.exec('CREATE TABLE notification (id TEXT PRIMARY KEY, message TEXT NOT NULL)');
    db.prepare('INSERT INTO notification (id, message) VALUES (?, ?)').run('a', 'Hello');

    migrateNotificationMessage(db, cols(db));

    expect(db.prepare('SELECT message FROM notification WHERE id = ?').get('a')).toEqual({ message: 'Hello' });
    db.close();
  });

  it('returns early when the table is missing', () => {
    const db = new BetterSqlite3(':memory:');

    expect(() => migrateNotificationMessage(db, cols(db))).not.toThrow();

    db.close();
  });
});

describe('migrateNotificationChannel', () => {
  let db: BetterSqlite3.Database;

  const createTables = (channelColumn = '') => {
    db.exec(`CREATE TABLE notification (id TEXT PRIMARY KEY, post_id TEXT, video_id TEXT, endpoint_url TEXT, thumbnail_url TEXT${channelColumn})`);
    db.exec('CREATE TABLE post (id TEXT PRIMARY KEY, channel_id TEXT NOT NULL)');
  };

  const addPost = (id: string, channelId: string) => {
    db.prepare('INSERT INTO post VALUES (?, ?)').run(id, channelId);
  };

  const addNotification = (row: { id: string; post_id?: string; video_id?: string; endpoint_url?: string; thumbnail_url?: string }) => {
    db.prepare('INSERT INTO notification (id, post_id, video_id, endpoint_url, thumbnail_url) VALUES (?, ?, ?, ?, ?)')
      .run(row.id, row.post_id ?? null, row.video_id ?? null, row.endpoint_url ?? null, row.thumbnail_url ?? null);
  };

  const getRow = (id: string) => db.prepare('SELECT post_id, channel_id FROM notification WHERE id = ?').get(id);

  beforeEach(() => {
    db = new BetterSqlite3(':memory:');
  });

  afterEach(() => {
    db.close();
  });

  it('does nothing in a new database', () => {
    expect(() => migrateNotificationChannel(db)).not.toThrow();
  });

  it('adds the column when there is no post table', () => {
    db.exec('CREATE TABLE notification (id TEXT PRIMARY KEY, post_id TEXT, endpoint_url TEXT, thumbnail_url TEXT)');
    migrateNotificationChannel(db);
    const names = (db.pragma('table_info(notification)') as { name: string }[]).map(c => c.name);
    expect(names).toContain('channel_id');
  });

  it('reads the channel of a post, and a second run changes nothing', () => {
    createTables();
    addPost('Ugk1', 'UC1');
    addNotification({ id: 'a', post_id: 'Ugk1', endpoint_url: '/post/Ugk1' });
    migrateNotificationChannel(db);
    migrateNotificationChannel(db);
    expect(getRow('a')).toEqual({ post_id: 'Ugk1', channel_id: 'UC1' });
  });

  it('reads the channel of a gift membership from its link', () => {
    createTables();
    addNotification({ id: 'a', endpoint_url: '/channel/UCx/membership' });
    migrateNotificationChannel(db);
    expect(getRow('a')).toEqual({ post_id: null, channel_id: 'UCx' });
  });

  it('reads a missing post ID from the link', () => {
    createTables();
    addPost('Ugk1', 'UC1');
    addNotification({ id: 'a', endpoint_url: '/post/Ugk1' });
    migrateNotificationChannel(db);
    expect(getRow('a')).toEqual({ post_id: 'Ugk1', channel_id: 'UC1' });
  });

  it('finds the channel of an unknown post by its avatar, if only one channel has it', () => {
    createTables();
    addPost('Ugk1', 'UC1');
    addPost('Ugk2', 'UC2');
    addPost('Ugk3', 'UC3');
    addNotification({ id: 'one', post_id: 'Ugk1', thumbnail_url: 'avatar1' });
    addNotification({ id: 'two', post_id: 'Ugk2', thumbnail_url: 'avatar2' });
    addNotification({ id: 'three', post_id: 'Ugk3', thumbnail_url: 'avatar2' });
    addNotification({ id: 'same', endpoint_url: '/post/Ugk8', thumbnail_url: 'avatar1' });
    addNotification({ id: 'unclear', endpoint_url: '/post/Ugk9', thumbnail_url: 'avatar2' });
    addNotification({ id: 'video', video_id: 'vid', endpoint_url: '/watch?v=vid', thumbnail_url: 'avatar1' });
    migrateNotificationChannel(db);
    expect(getRow('same')).toEqual({ post_id: 'Ugk8', channel_id: 'UC1' });
    expect(getRow('unclear')).toEqual({ post_id: 'Ugk9', channel_id: null });
    expect(getRow('video')).toEqual({ post_id: null, channel_id: null });
  });

  it('keeps a saved channel', () => {
    createTables(', channel_id TEXT');
    addPost('Ugk1', 'UC1');
    addNotification({ id: 'a', post_id: 'Ugk1' });
    db.exec("UPDATE notification SET channel_id = 'saved'");
    migrateNotificationChannel(db);
    expect(getRow('a')).toEqual({ post_id: 'Ugk1', channel_id: 'saved' });
  });
});
