import { Test, TestingModule } from '@nestjs/testing';
import { NotificationService } from './notification.service';
import { NotificationRepo } from './notification.repo';
import { PostRepo } from '../post/post.repo';
import { SseService } from '../sse/sse.service';
import { ConfigService } from '../config/config.service';
import { PostService } from '../post/post.service';
import { VideoRepo } from '../video/video.repo';

describe('NotificationService', () => {
  let service: NotificationService;
  let repo: { upsertAll: jest.Mock; findAll: jest.Mock };
  let postRepo: { upsert: jest.Mock };
  let postService: { registerOwner: jest.Mock };
  let sseService: { push: jest.Mock; subject: { next: jest.Mock } };
  let videoRepo: { findChannelIds: jest.Mock };

  const makeRaw = (id: string, text: string, opts?: { videoId?: string; linkedCommentId?: string; browseId?: string; params?: string }) => ({
    notification_id: id,
    short_message: { text, rtl: false },
    thumbnails: [{ url: `https://avatar/${id}.jpg` }],
    endpoint: {
      metadata: { url: `/watch?v=${opts?.videoId ?? id}` },
      payload: {
        videoId: opts?.videoId ?? id,
        linkedCommentId: opts?.linkedCommentId,
        browseId: opts?.browseId,
        params: opts?.params,
      },
    },
  });

  const FE_POST_PARAMS = 'wgNcEhhVQ0lqZGZqY1NhRWdkandiZ2p4QzNaV2caJFVna3g1WGwyNE9kZmZHTDVsMlVlSE9XZ1hfR3QtZFNZQmlIdiACWhhVQ0lqZGZqY1NhRWdkandiZ2p4QzNaV2c';

  beforeEach(async () => {
    repo = { upsertAll: jest.fn().mockResolvedValue([]), findAll: jest.fn() };
    postRepo = { upsert: jest.fn() };
    postService = { registerOwner: jest.fn() };
    sseService = { push: jest.fn(), subject: { next: jest.fn() } };
    videoRepo = { findChannelIds: jest.fn().mockResolvedValue(new Map()) };
    const configService = { getConfig: jest.fn().mockReturnValue({}) };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        NotificationService,
        { provide: NotificationRepo, useValue: repo },
        { provide: PostRepo, useValue: postRepo },
        { provide: PostService, useValue: postService },
        { provide: SseService, useValue: sseService },
        { provide: VideoRepo, useValue: videoRepo },
        { provide: ConfigService, useValue: configService },
      ],
    }).compile();
    service = module.get<NotificationService>(NotificationService);
  });

  it('should upsert all and return only new items', async () => {
    repo.upsertAll.mockResolvedValue(['1', '3']);
    const result = await service.processNotifications(
      [makeRaw('1', 'A'), makeRaw('2', 'B'), makeRaw('3', 'C')] as any,
      'UC123',
    );
    expect(result).toHaveLength(2);
    expect(result[0].id).toBe('1');
    expect(result[1].id).toBe('3');
    expect(repo.upsertAll).toHaveBeenCalledTimes(1);
  });

  it('should set owner_id on every row', async () => {
    repo.upsertAll.mockResolvedValue(['1']);
    await service.processNotifications([makeRaw('1', 'Test')] as any, 'UC456');
    const rows = repo.upsertAll.mock.calls[0][0];
    expect(rows[0].owner_id).toBe('UC456');
  });

  it('should leave owner_id undefined when channel not resolved', async () => {
    repo.upsertAll.mockResolvedValue(['1']);
    await service.processNotifications([makeRaw('1', 'Test')] as any);
    const rows = repo.upsertAll.mock.calls[0][0];
    expect(rows[0].owner_id).toBeUndefined();
  });

  it('should handle missing optional fields', async () => {
    repo.upsertAll.mockResolvedValue(['1000']);
    const raw = [{ notification_id: '1000', short_message: { text: 'Minimal', rtl: false }, thumbnails: [], endpoint: { metadata: {}, payload: {} } }];
    const result = await service.processNotifications(raw as any);
    expect(result[0].video_id).toBeUndefined();
    expect(result[0].linked_comment_id).toBeUndefined();
    expect(result[0].post_id).toBeUndefined();
    expect(result[0].thumbnail_url).toBeUndefined();
  });

  it('should extract linked_comment_id', async () => {
    repo.upsertAll.mockResolvedValue(['5000']);
    const raw = [makeRaw('5000', 'Comment', { linkedCommentId: 'lc123' })];
    const result = await service.processNotifications(raw as any);
    expect(result[0].linked_comment_id).toBe('lc123');
  });

  it('should parse FEpost_detail params and set post_id + upsert post', async () => {
    repo.upsertAll.mockResolvedValue(['8000']);
    const raw = [makeRaw('8000', 'Members post', { browseId: 'FEpost_detail', params: FE_POST_PARAMS, videoId: undefined })];
    const result = await service.processNotifications(raw as any, 'UC123');
    expect(result[0].post_id).toBe('Ugkx5Xl24OdffGL5l2UeHOWgX_Gt-dSYBiHv');
    expect(postRepo.upsert).toHaveBeenCalledWith({
      id: 'Ugkx5Xl24OdffGL5l2UeHOWgX_Gt-dSYBiHv',
      channel_id: 'UCIjdfjcSaEgdjwbgjxC3ZWg',
      created_at: expect.any(Number),
    });
  });

  it('should set the channel of a post', async () => {
    const raw = [makeRaw('8000', 'Members post', { browseId: 'FEpost_detail', params: FE_POST_PARAMS, videoId: undefined })];
    await service.processNotifications(raw as any, 'UC123');
    expect(repo.upsertAll.mock.calls[0][0][0].channel_id).toBe('UCIjdfjcSaEgdjwbgjxC3ZWg');
  });

  it('should set the channel of a gift membership from its link', async () => {
    const raw = { ...makeRaw('8001', 'You got a gift membership'), endpoint: { metadata: { url: '/channel/UCx/membership' }, payload: {} } };
    await service.processNotifications([raw] as any, 'UC123');
    expect(repo.upsertAll.mock.calls[0][0][0].channel_id).toBe('UCx');
  });

  it('should set the channel of a saved video, also in the live event', async () => {
    videoRepo.findChannelIds.mockResolvedValue(new Map([['vid1', 'UC1']]));
    repo.upsertAll.mockResolvedValue(['1', '2']);
    await service.processNotifications([makeRaw('1', 'A', { videoId: 'vid1' }), makeRaw('2', 'B', { videoId: 'vid2' })] as any, 'UC123');
    expect(videoRepo.findChannelIds).toHaveBeenCalledWith(['vid1', 'vid2']);
    expect(repo.upsertAll.mock.calls[0][0].map((row: any) => row.channel_id)).toEqual(['UC1', undefined]);
    expect(sseService.push.mock.calls[0][1].item.channel_id).toBe('UC1');
  });

  it('should leave the channel of an unknown video empty', async () => {
    await service.processNotifications([makeRaw('1', 'Video')] as any, 'UC123');
    expect(repo.upsertAll.mock.calls[0][0][0].channel_id).toBeUndefined();
  });

  it('should ignore post upsert errors', async () => {
    postRepo.upsert.mockRejectedValue(new Error('DB error'));
    repo.upsertAll.mockResolvedValue(['9000']);
    const raw = [makeRaw('9000', 'Members post', { browseId: 'FEpost_detail', params: FE_POST_PARAMS, videoId: undefined })];
    const result = await service.processNotifications(raw as any, 'UC123');
    // Should still set post_id on the row even if upsert failed
    expect(result[0].post_id).toBe('Ugkx5Xl24OdffGL5l2UeHOWgX_Gt-dSYBiHv');
    expect(result).toHaveLength(1);
  });

  it('should register owner when fetchPost is enabled', async () => {
    const configWithFetch = { getConfig: jest.fn().mockReturnValue({ fetchPost: true }) };
    const localModule = await Test.createTestingModule({
      providers: [
        NotificationService,
        { provide: NotificationRepo, useValue: { upsertAll: jest.fn().mockResolvedValue(['8000']), findAll: jest.fn() } },
        { provide: PostRepo, useValue: { upsert: jest.fn() } },
        { provide: PostService, useValue: { registerOwner: jest.fn() } },
        { provide: SseService, useValue: { push: jest.fn(), subject: { next: jest.fn() } } },
        { provide: VideoRepo, useValue: { findChannelIds: jest.fn().mockResolvedValue(new Map()) } },
        { provide: ConfigService, useValue: configWithFetch },
      ],
    }).compile();
    const localService = localModule.get<NotificationService>(NotificationService);
    const localPostService = localModule.get<{ registerOwner: jest.Mock }>(PostService as any);

    const raw = [makeRaw('8000', 'Members post', { browseId: 'FEpost_detail', params: FE_POST_PARAMS, videoId: undefined })];
    await localService.processNotifications(raw as any, 'UC123');

    expect(localPostService.registerOwner).toHaveBeenCalledWith(
      'Ugkx5Xl24OdffGL5l2UeHOWgX_Gt-dSYBiHv',
      'UC123',
    );
  });

  it('should not register owner when fetchPost is disabled (default)', async () => {
    repo.upsertAll.mockResolvedValue(['8000']);
    const raw = [makeRaw('8000', 'Members post', { browseId: 'FEpost_detail', params: FE_POST_PARAMS, videoId: undefined })];
    await service.processNotifications(raw as any, 'UC123');

    expect(postService.registerOwner).not.toHaveBeenCalled();
  });

  it('should not parse non-FEpost_detail notifications', async () => {
    repo.upsertAll.mockResolvedValue(['7000']);
    const raw = [makeRaw('7000', 'Video upload', { browseId: undefined, videoId: 'abc123' })];
    const result = await service.processNotifications(raw as any);
    expect(result[0].post_id).toBeUndefined();
    expect(postRepo.upsert).not.toHaveBeenCalled();
  });

  it('should return empty array when no new items', async () => {
    repo.upsertAll.mockResolvedValue([]);
    const result = await service.processNotifications(
      [makeRaw('1', 'Old')] as any,
      'UC123',
    );
    expect(result).toHaveLength(0);
  });

  it('should delegate getNotifications to repo.findAll', async () => {
    const result = { total: 42, items: [{ id: '1' }] };
    repo.findAll.mockResolvedValue(result);
    const got = await service.getNotifications({ limit: 10, offset: 0, channelId: 'UC1' });
    expect(got).toBe(result);
    expect(repo.findAll).toHaveBeenCalledWith({ limit: 10, offset: 0, channelId: 'UC1' });
  });

  it('should push new items to SSE with enriched fields', async () => {
    repo.upsertAll.mockResolvedValue(['1']);
    const raw = [makeRaw('1', 'SSE test', { videoId: 'vid123' })];
    const result = await service.processNotifications(raw as any, 'UC123');
    expect(result).toHaveLength(1);
    expect(sseService.push).toHaveBeenCalledTimes(1);
    expect(sseService.push).toHaveBeenCalledWith('notification.new', expect.objectContaining({
      item: expect.objectContaining({
        id: '1',
        _url: expect.any(String),
      }),
    }));
  });

  it('should not push when there are no new items', async () => {
    repo.upsertAll.mockResolvedValue([]);
    const raw = [makeRaw('1', 'Old')];
    await service.processNotifications(raw as any, 'UC123');
    expect(sseService.push).not.toHaveBeenCalled();
  });

  describe('processRawNotifications', () => {
    const rawVideo = () => ({
      notification_id: '1700000000',
      short_message: { text: 'Channel A uploaded: Video', rtl: false },
      thumbnails: [{ url: 'https://avatar/a.jpg' }],
      endpoint: {
        metadata: { url: '/watch?v=VID1' },
        payload: { videoId: 'VID1' },
      },
    });

    const rawPost = () => ({
      notification_id: '1700000001',
      short_message: { text: 'Channel A posted: Hello', rtl: false },
      thumbnails: [{ url: 'https://avatar/b.jpg' }],
      endpoint: {
        metadata: { url: '/post/Ugkx' },
        payload: { browseId: 'FEpost_detail', params: FE_POST_PARAMS },
      },
    });

    it('should map raw fields into a notification row', async () => {
      repo.upsertAll.mockResolvedValue(['1700000000']);
      const result = await service.processRawNotifications([rawVideo()], 'UC123');

      expect(repo.upsertAll.mock.calls[0][0][0]).toEqual({
        id: '1700000000',
        created_at: expect.any(Number),
        sent_at: 1700000,
        owner_id: 'UC123',
        video_id: 'VID1',
        linked_comment_id: undefined,
        endpoint_url: '/watch?v=VID1',
        message: 'Channel A uploaded: Video',
        thumbnail_url: 'https://avatar/a.jpg',
      });
      expect(result).toHaveLength(1);
      expect(result[0].id).toBe('1700000000');
    });

    it('should handle missing optional fields', async () => {
      repo.upsertAll.mockResolvedValue(['1700000002']);
      await service.processRawNotifications([{ notification_id: '1700000002' }], 'UC123');

      const row = repo.upsertAll.mock.calls[0][0][0];
      expect(row.message).toBe('');
      expect(row.video_id).toBeUndefined();
      expect(row.thumbnail_url).toBeUndefined();
    });

    it('should parse FEpost_detail params and upsert the post', async () => {
      repo.upsertAll.mockResolvedValue(['1700000001']);
      const result = await service.processRawNotifications([rawPost()], 'UC123');

      expect(result[0].post_id).toBe('Ugkx5Xl24OdffGL5l2UeHOWgX_Gt-dSYBiHv');
      expect(postRepo.upsert).toHaveBeenCalledWith({
        id: 'Ugkx5Xl24OdffGL5l2UeHOWgX_Gt-dSYBiHv',
        channel_id: 'UCIjdfjcSaEgdjwbgjxC3ZWg',
        created_at: expect.any(Number),
      });
    });

    it('should register owner when fetchPost is enabled', async () => {
      const configWithFetch = { getConfig: jest.fn().mockReturnValue({ fetchPost: true }) };
      const localModule = await Test.createTestingModule({
        providers: [
          NotificationService,
          { provide: NotificationRepo, useValue: { upsertAll: jest.fn().mockResolvedValue(['1700000001']), findAll: jest.fn() } },
          { provide: PostRepo, useValue: { upsert: jest.fn() } },
          { provide: PostService, useValue: { registerOwner: jest.fn() } },
          { provide: SseService, useValue: { push: jest.fn(), subject: { next: jest.fn() } } },
        { provide: VideoRepo, useValue: { findChannelIds: jest.fn().mockResolvedValue(new Map()) } },
          { provide: ConfigService, useValue: configWithFetch },
        ],
      }).compile();
      const localService = localModule.get<NotificationService>(NotificationService);
      const localPostService = localModule.get<{ registerOwner: jest.Mock }>(PostService as any);

      await localService.processRawNotifications([rawPost()], 'UC123');

      expect(localPostService.registerOwner).toHaveBeenCalledWith(
        'Ugkx5Xl24OdffGL5l2UeHOWgX_Gt-dSYBiHv',
        'UC123',
      );
    });

    it('should push new items to SSE', async () => {
      repo.upsertAll.mockResolvedValue(['1700000000']);
      await service.processRawNotifications([rawVideo()], 'UC123');

      expect(sseService.push).toHaveBeenCalledTimes(1);
      expect(sseService.push).toHaveBeenCalledWith('notification.new', expect.objectContaining({
        item: expect.objectContaining({
          id: '1700000000',
          _url: expect.any(String),
        }),
      }));
    });

    it('should not push when there are no new items', async () => {
      repo.upsertAll.mockResolvedValue([]);
      await service.processRawNotifications([rawVideo()], 'UC123');

      expect(sseService.push).not.toHaveBeenCalled();
    });

    it('should skip items without an id', async () => {
      repo.upsertAll.mockResolvedValue(['1700000000']);
      const raw = [
        { notification_id: undefined as unknown as string, short_message: { text: 'No id' } },
        rawVideo(),
      ];

      const result = await service.processRawNotifications(raw, 'UC123');

      expect(repo.upsertAll.mock.calls[0][0]).toHaveLength(1);
      expect(result).toHaveLength(1);
      expect(result[0].id).toBe('1700000000');
    });
  });
});
