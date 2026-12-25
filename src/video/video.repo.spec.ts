import { DataSource } from 'typeorm';
import { Video } from '../db/video.entity';
import { VideoRepo } from './video.repo';

describe('VideoRepo', () => {
  let dataSource: DataSource;
  let repo: VideoRepo;

  beforeEach(async () => {
    dataSource = await new DataSource({
      type: 'better-sqlite3',
      database: ':memory:',
      entities: [Video],
      synchronize: true,
    }).initialize();
    repo = new VideoRepo(dataSource.getRepository(Video));
  });

  afterEach(async () => {
    await dataSource.destroy();
  });

  it('saves and finds a video', async () => {
    await repo.insert({ id: 'vid', channel_id: 'UC1', title: 'Title' });
    expect(await repo.findById('vid')).toMatchObject({ id: 'vid', channel_id: 'UC1', title: 'Title', published_at: null });
    expect(await repo.findById('other')).toBeNull();
  });

  it('gives the channels of the saved videos only', async () => {
    await repo.insert({ id: 'a', channel_id: 'UC1' });
    await repo.insert({ id: 'b', channel_id: 'UC2' });
    await repo.insert({ id: 'gone' });
    expect(await repo.findChannelIds(['a', 'gone', 'x'])).toEqual(new Map([['a', 'UC1']]));
    expect(await repo.findChannelIds([])).toEqual(new Map());
  });
});
