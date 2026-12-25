import { NotificationChannelService } from './notification-channel.service';

describe('NotificationChannelService', () => {
  const INTERVAL = 1000;

  let repo: { findUnknownChannelId: jest.Mock; findVideoIdToLookup: jest.Mock; setVideoChannel: jest.Mock };
  let videoRepo: { findById: jest.Mock; insert: jest.Mock };
  let channelService: { fetchChannel: jest.Mock };
  let yt: { getBasicInfo: jest.Mock };
  let ytProvider: { initAnonymousYt: jest.Mock; resetAnonymousYt: jest.Mock };
  let config: { channelLookupIntervalMs: number; channelLookupBatchSize: number; maxBackoffMs: number };
  let service: NotificationChannelService;

  const wait = (ms: number) => jest.advanceTimersByTimeAsync(ms);

  beforeEach(() => {
    jest.useFakeTimers();
    repo = {
      findUnknownChannelId: jest.fn().mockResolvedValue(undefined),
      findVideoIdToLookup: jest.fn().mockResolvedValue(undefined),
      setVideoChannel: jest.fn().mockResolvedValue(undefined),
    };
    videoRepo = { findById: jest.fn().mockResolvedValue(null), insert: jest.fn().mockResolvedValue(undefined) };
    channelService = { fetchChannel: jest.fn().mockResolvedValue({}) };
    yt = { getBasicInfo: jest.fn().mockResolvedValue({ basic_info: { channel_id: 'UC1' } }) };
    ytProvider = { initAnonymousYt: jest.fn().mockResolvedValue(yt), resetAnonymousYt: jest.fn() };
    config = { channelLookupIntervalMs: INTERVAL, channelLookupBatchSize: 1, maxBackoffMs: 5000 };
    service = new NotificationChannelService(
      repo as any,
      videoRepo as any,
      channelService as any,
      ytProvider as any,
      { getConfig: () => config } as any,
    );
    jest.spyOn(service['logger'], 'warn').mockImplementation();
  });

  afterEach(() => {
    service.onModuleDestroy();
    jest.useRealTimers();
  });

  it('fetches an unknown channel first, without a video lookup in the same run', async () => {
    repo.findUnknownChannelId.mockResolvedValueOnce('UC9');
    repo.findVideoIdToLookup.mockResolvedValue('vid');
    await service.tick();
    expect(channelService.fetchChannel).toHaveBeenCalledWith(yt, 'UC9');
    expect(yt.getBasicInfo).not.toHaveBeenCalled();
  });

  it('asks for a channel only once', async () => {
    repo.findUnknownChannelId.mockResolvedValueOnce('UC9');
    await service.tick();
    await service.tick();
    expect(repo.findUnknownChannelId.mock.calls[1][0]).toEqual(['UC9']);
  });

  it('uses a saved video without a request', async () => {
    repo.findVideoIdToLookup.mockResolvedValueOnce('vid');
    videoRepo.findById.mockResolvedValueOnce({ id: 'vid', channel_id: 'UCsaved' });
    await service.tick();
    expect(videoRepo.findById).toHaveBeenCalledWith('vid');
    expect(repo.setVideoChannel).toHaveBeenCalledWith('vid', 'UCsaved');
    expect(yt.getBasicInfo).not.toHaveBeenCalled();
    expect(videoRepo.insert).not.toHaveBeenCalled();
  });

  it('saves the title and publish date of a video', async () => {
    jest.setSystemTime(1234);
    repo.findVideoIdToLookup.mockResolvedValueOnce('vid');
    yt.getBasicInfo.mockResolvedValueOnce({ basic_info: { channel_id: 'UC1', title: 'Title', publish_date: '2026-12-16T07:22:39-08:00' } });
    await service.tick();
    expect(videoRepo.insert).toHaveBeenCalledWith({
      id: 'vid', channel_id: 'UC1', created_at: 1234, fetched_at: 1234, published_at: Date.UTC(2026, 11, 16, 15, 22, 39), title: 'Title',
    });
  });

  it.each([undefined, null, 'no date'])('saves a video with the publish date %s', async (publishDate) => {
    repo.findVideoIdToLookup.mockResolvedValueOnce('vid');
    yt.getBasicInfo.mockResolvedValueOnce({ basic_info: { channel_id: 'UC1', publish_date: publishDate } });
    await service.tick();
    expect(videoRepo.insert.mock.calls[0][0].published_at).toBeUndefined();
  });

  it('saves the channel of a video', async () => {
    repo.findVideoIdToLookup.mockResolvedValueOnce('vid');
    await service.tick();
    expect(yt.getBasicInfo).toHaveBeenCalledWith('vid');
    expect(repo.setVideoChannel).toHaveBeenCalledWith('vid', 'UC1');
  });

  it('makes no request when there is nothing to do, and plans the next run', async () => {
    service.onApplicationBootstrap();
    await wait(INTERVAL);
    await wait(INTERVAL);
    expect(repo.findVideoIdToLookup).toHaveBeenCalledTimes(2);
    expect(yt.getBasicInfo).not.toHaveBeenCalled();
  });

  it('never starts a second lookup before the first one ends', async () => {
    let finish = (_info: unknown) => { };
    repo.findVideoIdToLookup.mockResolvedValue('vid');
    yt.getBasicInfo.mockReturnValueOnce(new Promise((resolve) => {
      finish = resolve;
    }));
    service.onApplicationBootstrap();
    await wait(INTERVAL * 10);
    expect(yt.getBasicInfo).toHaveBeenCalledTimes(1);

    finish({ basic_info: { channel_id: 'UC1' } });
    await wait(INTERVAL - 1);
    expect(yt.getBasicInfo).toHaveBeenCalledTimes(1);
    await wait(1);
    expect(yt.getBasicInfo).toHaveBeenCalledTimes(2);
  });

  it.each([
    ['an unavailable video', () => Promise.reject(new Error('This video is unavailable'))],
    ['a private video', () => Promise.resolve({ basic_info: {}, playability_status: { status: 'LOGIN_REQUIRED', reason: 'Private video' } })],
    ['a video that cannot be played', () => Promise.resolve({ basic_info: {}, playability_status: { status: 'UNPLAYABLE', reason: 'Video unavailable' } })],
  ])('skips %s without a longer wait', async (_name, answer) => {
    repo.findVideoIdToLookup.mockResolvedValue('vid');
    yt.getBasicInfo.mockImplementationOnce(answer);
    service.onApplicationBootstrap();
    await wait(INTERVAL);
    expect(repo.setVideoChannel).not.toHaveBeenCalled();
    expect(videoRepo.insert).not.toHaveBeenCalled();
    await wait(INTERVAL);
    expect(repo.findVideoIdToLookup.mock.calls[1][0]).toEqual(['vid']);
  });

  it.each([
    ['a sign-in request', { status: 'LOGIN_REQUIRED', reason: 'Sign in to confirm you’re not a bot' }],
    ['no status', undefined],
  ])('waits longer and uses a new session after an answer without a channel and with %s', async (_name, status) => {
    repo.findVideoIdToLookup.mockResolvedValue('vid');
    yt.getBasicInfo.mockResolvedValue({ basic_info: {}, playability_status: status });
    await service.tick();
    expect(service['getDelay']()).toBe(2000);
    await service.tick();
    expect(service['getDelay']()).toBe(4000);
    expect(ytProvider.resetAnonymousYt).toHaveBeenCalledTimes(2);
    expect(videoRepo.insert).not.toHaveBeenCalled();
  });

  it('waits longer after each other error, up to the maximum, and resets after a success', async () => {
    repo.findVideoIdToLookup.mockResolvedValue('vid');
    yt.getBasicInfo
      .mockRejectedValueOnce(new Error('429'))
      .mockRejectedValueOnce(new Error('429'))
      .mockRejectedValueOnce(new Error('429'));
    service.onApplicationBootstrap();

    // First run, then after 2 s, 4 s and 5 s (the maximum), then the normal interval again
    for (const [index, delay] of [INTERVAL, 2000, 4000, 5000, INTERVAL].entries()) {
      await wait(delay - 1);
      expect(yt.getBasicInfo).toHaveBeenCalledTimes(index);
      await wait(1);
      expect(yt.getBasicInfo).toHaveBeenCalledTimes(index + 1);
    }
    expect(repo.findVideoIdToLookup.mock.calls[1][0]).toEqual(['vid']);
  });

  it('keeps the wait when there is nothing to do after an error', async () => {
    repo.findVideoIdToLookup.mockResolvedValueOnce('vid');
    yt.getBasicInfo.mockRejectedValueOnce(new Error('429'));
    service.onApplicationBootstrap();
    await wait(INTERVAL);
    await wait(2000);
    expect(repo.findVideoIdToLookup).toHaveBeenCalledTimes(2);
    await wait(1999);
    expect(repo.findVideoIdToLookup).toHaveBeenCalledTimes(2);
  });

  it('goes on after a database error', async () => {
    repo.findUnknownChannelId.mockRejectedValueOnce(new Error('database is locked'));
    service.onApplicationBootstrap();
    await wait(INTERVAL);
    await wait(2000);
    expect(repo.findUnknownChannelId).toHaveBeenCalledTimes(2);
  });

  describe('with a batch of 3', () => {
    beforeEach(() => {
      config.channelLookupBatchSize = 3;
      repo.findVideoIdToLookup.mockResolvedValue('vid');
    });

    it('makes 3 lookups in each run', async () => {
      service.onApplicationBootstrap();
      await wait(INTERVAL);
      expect(yt.getBasicInfo).toHaveBeenCalledTimes(3);
      await wait(INTERVAL - 1);
      expect(yt.getBasicInfo).toHaveBeenCalledTimes(3);
      await wait(1);
      expect(yt.getBasicInfo).toHaveBeenCalledTimes(6);
    });

    it('starts a lookup only when the one before it ends', async () => {
      let finish = (_info: unknown) => { };
      yt.getBasicInfo.mockReturnValueOnce(new Promise((resolve) => {
        finish = resolve;
      }));
      service.onApplicationBootstrap();
      await wait(INTERVAL * 10);
      expect(yt.getBasicInfo).toHaveBeenCalledTimes(1);
      finish({ basic_info: { channel_id: 'UC1' } });
      await wait(0);
      expect(yt.getBasicInfo).toHaveBeenCalledTimes(3);
    });

    it('ends the run after an error', async () => {
      yt.getBasicInfo.mockRejectedValueOnce(new Error('429'));
      service.onApplicationBootstrap();
      await wait(INTERVAL);
      expect(yt.getBasicInfo).toHaveBeenCalledTimes(1);
      await wait(2000);
      expect(yt.getBasicInfo).toHaveBeenCalledTimes(4);
    });

    it('ends the run when there is nothing to do', async () => {
      repo.findVideoIdToLookup.mockReset().mockResolvedValueOnce('vid').mockResolvedValue(undefined);
      service.onApplicationBootstrap();
      await wait(INTERVAL);
      expect(repo.findVideoIdToLookup).toHaveBeenCalledTimes(2);
    });

    it('ends the run when the server stops', async () => {
      yt.getBasicInfo.mockImplementationOnce(async () => {
        service.onModuleDestroy();
        return { basic_info: { channel_id: 'UC1' } };
      });
      service.onApplicationBootstrap();
      await wait(INTERVAL * 10);
      expect(yt.getBasicInfo).toHaveBeenCalledTimes(1);
    });
  });

  it.each([0, -1])('does not start with the interval %d', async (interval) => {
    config.channelLookupIntervalMs = interval;
    service.onApplicationBootstrap();
    await wait(60000);
    expect(repo.findUnknownChannelId).not.toHaveBeenCalled();
  });

  it('plans no run after the server stops during a lookup', async () => {
    let finish = (_info: unknown) => { };
    repo.findVideoIdToLookup.mockResolvedValue('vid');
    yt.getBasicInfo.mockReturnValueOnce(new Promise((resolve) => {
      finish = resolve;
    }));
    service.onApplicationBootstrap();
    await wait(INTERVAL);
    service.onModuleDestroy();
    finish({ basic_info: { channel_id: 'UC1' } });
    await wait(INTERVAL * 10);
    expect(jest.getTimerCount()).toBe(0);
    expect(yt.getBasicInfo).toHaveBeenCalledTimes(1);
  });
});
