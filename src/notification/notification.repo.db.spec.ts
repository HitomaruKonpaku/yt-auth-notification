import { DataSource } from 'typeorm';
import { Channel } from '../db/channel.entity';
import { Notification } from '../db/notification.entity';
import { Video } from '../db/video.entity';
import { NotificationRepo } from './notification.repo';

describe('NotificationRepo with a database', () => {
  let dataSource: DataSource;
  let repo: NotificationRepo;

  const save = (row: Partial<Notification>) => dataSource.getRepository(Notification).save({ sent_at: 1, message: '', ...row });

  const getChannelId = async (id: string) => {
    const notification = await repo.findById(id);
    return notification?.channel_id;
  };

  beforeEach(async () => {
    dataSource = await new DataSource({
      type: 'better-sqlite3',
      database: ':memory:',
      entities: [
        Channel,
        Notification,
        Video,
      ],
      synchronize: true,
    }).initialize();
    repo = new NotificationRepo(dataSource.getRepository(Notification));
  });

  afterEach(async () => {
    await dataSource.destroy();
  });

  it('filters by owner and channel together', async () => {
    await save({ id: 'a', owner_id: 'UCo', channel_id: 'UC1' });
    await save({ id: 'b', owner_id: 'UCo', channel_id: 'UC2' });
    await save({ id: 'c', owner_id: 'UCx', channel_id: 'UC1' });
    const result = await repo.findAll({ limit: 10, offset: 0, ownerId: 'UCo', channelId: 'UC1' });
    expect(result.items.map(item => item.id)).toEqual(['a']);
  });

  it('lists the channels with a count, highest first', async () => {
    await dataSource.getRepository(Channel).save([
      { id: 'UC1', name: 'One', handle: '@one', thumbnail_url: 'avatar' },
      { id: 'UC9', name: 'Without notifications' },
    ]);
    await save({ id: 'a', channel_id: 'UC1' });
    await save({ id: 'b', channel_id: 'UC2' });
    await save({ id: 'c', channel_id: 'UC2' });
    await save({ id: 'd' });
    expect(await repo.findChannels()).toEqual([
      { id: 'UC2', handle: null, name: null, thumbnail_url: null, count: 2 },
      { id: 'UC1', handle: '@one', name: 'One', thumbnail_url: 'avatar', count: 1 },
    ]);
  });

  it('keeps the saved channel of a video when a poll has a post and this video', async () => {
    await save({ id: 'video', video_id: 'vid', channel_id: 'UC1' });
    const newIds = await repo.upsertAll([
      { id: 'video', sent_at: 1, message: 'new text', video_id: 'vid', channel_id: undefined },
      { id: 'post', sent_at: 2, message: '', post_id: 'Ugk1', channel_id: 'UC2' },
    ]);
    expect(newIds).toEqual(['post']);
    expect(await getChannelId('video')).toBe('UC1');
    const video = await repo.findById('video');
    expect(video?.message).toBe('new text');
    expect(await getChannelId('post')).toBe('UC2');
  });

  it('finds a channel that is not saved, without the skipped ones', async () => {
    await dataSource.getRepository(Channel).save({ id: 'UC1' });
    await save({ id: 'a', channel_id: 'UC1' });
    await save({ id: 'b', channel_id: 'UC2' });
    await save({ id: 'c' });
    expect(await repo.findUnknownChannelIds([], 10)).toEqual(['UC2']);
    expect(await repo.findUnknownChannelIds(['UC2'], 10)).toEqual([]);
  });

  it('finds the videos that are not saved or have no channel, the newest first, without the skipped ones', async () => {
    await dataSource.getRepository(Video).save([{ id: 'done', channel_id: 'UC1' }, { id: 'old', channel_id: 'UC1' }]);
    await save({ id: 'a', sent_at: 1, video_id: 'old' });
    await save({ id: 'b', sent_at: 2, video_id: 'new' });
    await save({ id: 'c', sent_at: 3, video_id: 'done', channel_id: 'UC1' });
    await save({ id: 'd', sent_at: 4 });
    await save({ id: 'e', sent_at: 0, video_id: 'notSaved', channel_id: 'UC1' });
    expect(await repo.findVideoIdsToLookup([], 10)).toEqual(['new', 'old', 'notSaved']);
    expect(await repo.findVideoIdsToLookup([], 2)).toEqual(['new', 'old']);
    expect(await repo.findVideoIdsToLookup(['new'], 10)).toEqual(['old', 'notSaved']);
    expect(await repo.findVideoIdsToLookup(['new', 'old', 'notSaved'], 10)).toEqual([]);
  });

  it('does not give a saved video without a channel again', async () => {
    await dataSource.getRepository(Video).save({ id: 'gone' });
    await save({ id: 'a', video_id: 'gone' });
    expect(await repo.findVideoIdsToLookup([], 10)).toEqual([]);
  });

  it('gives each video one time, by its newest notification', async () => {
    await save({ id: 'a', sent_at: 1, video_id: 'x' });
    await save({ id: 'b', sent_at: 2, video_id: 'y' });
    await save({ id: 'c', sent_at: 3, video_id: 'x' });
    expect(await repo.findVideoIdsToLookup([], 10)).toEqual(['x', 'y']);
  });

  it('gives each unknown channel one time', async () => {
    await save({ id: 'a', channel_id: 'UC1' });
    await save({ id: 'b', channel_id: 'UC1' });
    await save({ id: 'c', channel_id: 'UC2' });
    const channelIds = await repo.findUnknownChannelIds([], 10);
    expect(channelIds.sort()).toEqual(['UC1', 'UC2']);
    expect(await repo.findUnknownChannelIds([], 1)).toHaveLength(1);
  });

  it('sets the channel on all rows of a video that have none', async () => {
    await save({ id: 'a', video_id: 'vid' });
    await save({ id: 'b', video_id: 'vid' });
    await save({ id: 'c', video_id: 'vid', channel_id: 'saved' });
    await save({ id: 'd', video_id: 'other' });
    await repo.setVideoChannel('vid', 'UC1');
    expect(await Promise.all(['a', 'b', 'c', 'd'].map(getChannelId))).toEqual(['UC1', 'UC1', 'saved', null]);
  });
});
