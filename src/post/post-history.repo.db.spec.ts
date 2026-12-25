import { DataSource } from 'typeorm';
import { PostHistory } from '../db/post-history.entity';
import { PostHistoryRepo } from './post-history.repo';

describe('PostHistoryRepo with a database', () => {
  let dataSource: DataSource;
  let repo: PostHistoryRepo;

  beforeEach(async () => {
    dataSource = await new DataSource({
      type: 'better-sqlite3',
      database: ':memory:',
      entities: [
        PostHistory,
      ],
      synchronize: true,
    }).initialize();
    repo = new PostHistoryRepo(dataSource.getRepository(PostHistory));
  });

  afterEach(async () => {
    await dataSource.destroy();
  });

  it('finds the history of one post, oldest first', async () => {
    await repo.insert({ id: 'b', post_id: 'Ugk1', created_at: 2, key: 'content', value: { text: 'b' } });
    await repo.insert({ id: 'a', post_id: 'Ugk1', created_at: 1, key: 'content', value: { text: 'a' } });
    await repo.insert({ id: 'c', post_id: 'Ugk2', created_at: 1, key: 'content', value: { text: 'c' } });
    expect(await repo.findByPost('Ugk1')).toEqual([
      { key: 'content', created_at: 1, value: { text: 'a' } },
      { key: 'content', created_at: 2, value: { text: 'b' } },
    ]);
  });
});
