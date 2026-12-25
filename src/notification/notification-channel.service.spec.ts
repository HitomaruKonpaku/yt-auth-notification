import { NotificationChannelService } from './notification-channel.service';

describe('NotificationChannelService', () => {
  const INTERVAL = 1000;

  /** Bottleneck starts each function with a timer of some milliseconds. This time is sufficient for a full batch. */
  const SETTLE = 100;

  let repo: { findUnknownChannelIds: jest.Mock; findVideoIdsToLookup: jest.Mock; setVideoChannel: jest.Mock };
  let videoRepo: { findById: jest.Mock; insert: jest.Mock };
  let channelService: { fetchChannel: jest.Mock };
  let yt: { getBasicInfo: jest.Mock; actions: { execute: jest.Mock } };
  let ytProvider: { initAnonymousYt: jest.Mock; resetAnonymousYt: jest.Mock };
  let config: { channelLookupIntervalMs: number; channelLookupBatchSize: number; channelLookupConcurrent: number; maxBackoffMs: number };
  let service: NotificationChannelService;

  const wait = (ms: number) => jest.advanceTimersByTimeAsync(ms);

  const tick = async () => {
    const run = service.tick();
    await wait(SETTLE);
    await run;
  };

  /** Starts the job. After this, `wait(delay)` makes one run and lets it end. */
  const start = async () => {
    service.onApplicationBootstrap();
    await wait(SETTLE);
  };

  beforeEach(() => {
    jest.useFakeTimers();
    repo = {
      findUnknownChannelIds: jest.fn().mockResolvedValue([]),
      findVideoIdsToLookup: jest.fn().mockResolvedValue([]),
      setVideoChannel: jest.fn().mockResolvedValue(undefined),
    };
    videoRepo = { findById: jest.fn().mockResolvedValue(null), insert: jest.fn().mockResolvedValue(undefined) };
    channelService = { fetchChannel: jest.fn().mockResolvedValue({}) };
    yt = {
      getBasicInfo: jest.fn().mockResolvedValue({ basic_info: { channel_id: 'UC1' } }),
      actions: { execute: jest.fn().mockResolvedValue({ data: {} }) },
    };
    ytProvider = { initAnonymousYt: jest.fn().mockResolvedValue(yt), resetAnonymousYt: jest.fn() };
    config = { channelLookupIntervalMs: INTERVAL, channelLookupBatchSize: 10, channelLookupConcurrent: 2, maxBackoffMs: 5000 };
    service = new NotificationChannelService(
      repo as any,
      videoRepo as any,
      channelService as any,
      ytProvider as any,
      { getConfig: () => config } as any,
    );
    jest.spyOn(service['logger'], 'warn').mockImplementation();
    jest.spyOn(service['logger'], 'log').mockImplementation();
  });

  afterEach(() => {
    service.onModuleDestroy();
    jest.restoreAllMocks();
    jest.useRealTimers();
  });

  it('fills the batch with videos after the unknown channels', async () => {
    config.channelLookupBatchSize = 3;
    repo.findUnknownChannelIds.mockResolvedValueOnce(['UC9']);
    repo.findVideoIdsToLookup.mockResolvedValueOnce(['vid']);
    await tick();
    expect(repo.findUnknownChannelIds).toHaveBeenCalledWith([], 3);
    expect(repo.findVideoIdsToLookup).toHaveBeenCalledWith([], 2);
    expect(channelService.fetchChannel).toHaveBeenCalledWith(yt, 'UC9');
    expect(yt.getBasicInfo).toHaveBeenCalledWith('vid');
  });

  it('does not ask for videos when the channels fill the batch', async () => {
    config.channelLookupBatchSize = 1;
    repo.findUnknownChannelIds.mockResolvedValueOnce(['UC9']);
    await tick();
    expect(repo.findVideoIdsToLookup).not.toHaveBeenCalled();
  });

  it('asks for a channel only once', async () => {
    repo.findUnknownChannelIds.mockResolvedValueOnce(['UC9']);
    await tick();
    await tick();
    expect(repo.findUnknownChannelIds.mock.calls[1][0]).toEqual(['UC9']);
  });

  it('uses a saved video without a request', async () => {
    repo.findVideoIdsToLookup.mockResolvedValueOnce(['vid']);
    videoRepo.findById.mockResolvedValueOnce({ id: 'vid', channel_id: 'UCsaved' });
    await tick();
    expect(videoRepo.findById).toHaveBeenCalledWith('vid');
    expect(repo.setVideoChannel).toHaveBeenCalledWith('vid', 'UCsaved');
    expect(yt.getBasicInfo).not.toHaveBeenCalled();
    expect(videoRepo.insert).not.toHaveBeenCalled();
  });

  it('saves the title and publish date of a video', async () => {
    jest.spyOn(Date, 'now').mockReturnValue(1234);
    repo.findVideoIdsToLookup.mockResolvedValueOnce(['vid']);
    yt.getBasicInfo.mockResolvedValueOnce({ basic_info: { channel_id: 'UC1', title: 'Title', publish_date: '2026-12-16T07:22:39-08:00' } });
    await tick();
    expect(videoRepo.insert).toHaveBeenCalledWith({
      id: 'vid', channel_id: 'UC1', created_at: 1234, fetched_at: 1234, published_at: Date.UTC(2026, 11, 16, 15, 22, 39), title: 'Title',
    });
  });

  it.each([undefined, null, 'no date'])('saves a video with the publish date %s', async (publishDate) => {
    repo.findVideoIdsToLookup.mockResolvedValueOnce(['vid']);
    yt.getBasicInfo.mockResolvedValueOnce({ basic_info: { channel_id: 'UC1', publish_date: publishDate } });
    await tick();
    expect(videoRepo.insert.mock.calls[0][0].published_at).toBeUndefined();
  });

  it('saves the channel of a video', async () => {
    repo.findVideoIdsToLookup.mockResolvedValueOnce(['vid']);
    await tick();
    expect(yt.getBasicInfo).toHaveBeenCalledWith('vid');
    expect(repo.setVideoChannel).toHaveBeenCalledWith('vid', 'UC1');
  });

  it('makes no request when there is nothing to do, and plans the next run', async () => {
    await start();
    await wait(INTERVAL);
    await wait(INTERVAL);
    expect(repo.findVideoIdsToLookup).toHaveBeenCalledTimes(2);
    expect(yt.getBasicInfo).not.toHaveBeenCalled();
  });

  it('never starts a second run before the first one ends', async () => {
    let finish = (_info: unknown) => { };
    repo.findVideoIdsToLookup.mockResolvedValue(['vid']);
    yt.getBasicInfo.mockReturnValueOnce(new Promise((resolve) => {
      finish = resolve;
    }));
    await start();
    await wait(INTERVAL * 10);
    expect(yt.getBasicInfo).toHaveBeenCalledTimes(1);

    finish({ basic_info: { channel_id: 'UC1' } });
    await wait(SETTLE);
    await wait(INTERVAL - SETTLE * 2);
    expect(yt.getBasicInfo).toHaveBeenCalledTimes(1);
    await wait(SETTLE * 2);
    expect(yt.getBasicInfo).toHaveBeenCalledTimes(2);
  });

  /** The error of youtubei.js for the status `ERROR`. */
  const createUnavailableError = (reason: string) => Object.assign(new Error('This video is unavailable'), { info: { status: 'ERROR', reason } });

  it.each([
    ['a deleted video', () => Promise.reject(createUnavailableError('This video is unavailable'))],
    ['a private video', () => Promise.resolve({ basic_info: {}, playability_status: { status: 'LOGIN_REQUIRED', reason: 'Private video' } })],
  ])('saves %s without a channel, without a longer wait', async (_name, answer) => {
    jest.spyOn(Date, 'now').mockReturnValue(1234);
    repo.findVideoIdsToLookup.mockResolvedValueOnce(['vid']);
    yt.getBasicInfo.mockImplementationOnce(answer);
    await tick();
    expect(videoRepo.insert.mock.calls).toEqual([[{ id: 'vid', created_at: 1234, fetched_at: 1234 }]]);
    expect(repo.setVideoChannel).not.toHaveBeenCalled();
    expect(service['logger'].log).toHaveBeenCalledWith(expect.stringMatching(/^Video vid is gone: (ERROR|LOGIN_REQUIRED) .+/));
    expect(service['getDelay']()).toBe(INTERVAL);
  });

  it('does not save a video when YouTube limits the requests', async () => {
    repo.findVideoIdsToLookup.mockResolvedValueOnce(['vid']);
    yt.getBasicInfo.mockRejectedValueOnce(createUnavailableError('This content isn’t available, try again later.'));
    await tick();
    expect(videoRepo.insert).not.toHaveBeenCalled();
    expect(service['getDelay']()).toBe(2000);
    expect(ytProvider.resetAnonymousYt).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['a sign-in request', { status: 'LOGIN_REQUIRED', reason: 'Sign in to confirm you’re not a bot' }],
    ['an unclear status', { status: 'UNPLAYABLE', reason: 'The page needs to be reloaded.' }],
    ['no status', undefined],
  ])('waits longer and uses a new session after an answer without a channel and with %s', async (_name, status) => {
    repo.findVideoIdsToLookup.mockResolvedValue(['vid']);
    yt.getBasicInfo.mockResolvedValue({ basic_info: {}, playability_status: status });
    await tick();
    expect(service['getDelay']()).toBe(2000);
    await tick();
    expect(service['getDelay']()).toBe(4000);
    expect(ytProvider.resetAnonymousYt).toHaveBeenCalledTimes(2);
    expect(videoRepo.insert).not.toHaveBeenCalled();
  });

  describe('when YouTube asks to sign in', () => {
    const createPage = (contents: unknown[]) => ({
      data: { contents: { twoColumnWatchNextResults: { results: { results: { contents } } } } },
    });

    beforeEach(() => {
      repo.findVideoIdsToLookup.mockResolvedValueOnce(['vid']);
      yt.getBasicInfo.mockResolvedValue({
        basic_info: {},
        playability_status: { status: 'LOGIN_REQUIRED', reason: 'Sign in to confirm you’re not a bot' },
      });
    });

    it('takes the channel from the watch page, without a longer wait', async () => {
      yt.actions.execute.mockResolvedValueOnce(createPage([
        { videoPrimaryInfoRenderer: { title: { runs: [{ text: 'Title' }] } } },
        { videoSecondaryInfoRenderer: { owner: { videoOwnerRenderer: { navigationEndpoint: { browseEndpoint: { browseId: 'UC2' } } } } } },
      ]));
      await tick();
      expect(yt.actions.execute).toHaveBeenCalledWith('/next', { videoId: 'vid' });
      expect(videoRepo.insert.mock.calls[0][0]).toMatchObject({ id: 'vid', channel_id: 'UC2', title: 'Title' });
      expect(repo.setVideoChannel).toHaveBeenCalledWith('vid', 'UC2');
      expect(service['getDelay']()).toBe(INTERVAL);
    });

    it('skips a video without a channel on the watch page until a restart, and does not save it', async () => {
      yt.actions.execute.mockResolvedValueOnce(createPage([]));
      await tick();
      expect(videoRepo.insert).not.toHaveBeenCalled();
      expect(service['getDelay']()).toBe(INTERVAL);
      await tick();
      expect(repo.findVideoIdsToLookup.mock.calls[1][0]).toEqual(['vid']);
    });
  });

  it('does not ask for the watch page when the first answer is clear', async () => {
    repo.findVideoIdsToLookup.mockResolvedValueOnce(['vid']);
    await tick();
    expect(yt.actions.execute).not.toHaveBeenCalled();
  });

  it('waits longer after each other error, up to the maximum, and resets after a success', async () => {
    repo.findVideoIdsToLookup.mockResolvedValue(['vid']);
    yt.getBasicInfo
      .mockRejectedValueOnce(new Error('429'))
      .mockRejectedValueOnce(new Error('429'))
      .mockRejectedValueOnce(new Error('429'));
    await start();

    // First run, then after 2 s, 4 s and 5 s (the maximum), then the normal interval again
    for (const [index, delay] of [INTERVAL, 2000, 4000, 5000, INTERVAL].entries()) {
      await wait(delay - SETTLE * 2);
      expect(yt.getBasicInfo).toHaveBeenCalledTimes(index);
      await wait(SETTLE * 2);
      expect(yt.getBasicInfo).toHaveBeenCalledTimes(index + 1);
    }
    expect(repo.findVideoIdsToLookup.mock.calls[1][0]).toEqual(['vid']);
  });

  it('keeps the wait when there is nothing to do after an error', async () => {
    repo.findVideoIdsToLookup.mockResolvedValueOnce(['vid']);
    yt.getBasicInfo.mockRejectedValueOnce(new Error('429'));
    await start();
    await wait(INTERVAL);
    await wait(2000);
    expect(repo.findVideoIdsToLookup).toHaveBeenCalledTimes(2);
    await wait(2000 - SETTLE * 2);
    expect(repo.findVideoIdsToLookup).toHaveBeenCalledTimes(2);
  });

  it('goes on after a database error', async () => {
    repo.findUnknownChannelIds.mockRejectedValueOnce(new Error('database is locked'));
    await start();
    await wait(INTERVAL);
    await wait(2000);
    expect(repo.findUnknownChannelIds).toHaveBeenCalledTimes(2);
  });

  describe('with 5 videos', () => {
    const VIDEO_IDS = ['v1', 'v2', 'v3', 'v4', 'v5'];

    let answers: Record<string, { resolve: () => void; reject: (err: Error) => void }>;

    const getSkippedIds = (run: number) => repo.findVideoIdsToLookup.mock.calls[run][0];

    beforeEach(async () => {
      answers = {};
      repo.findVideoIdsToLookup.mockResolvedValueOnce(VIDEO_IDS);
      yt.getBasicInfo.mockImplementation((id: string) => new Promise((resolve, reject) => {
        answers[id] = { resolve: () => resolve({ basic_info: { channel_id: 'UC1' } }), reject };
      }));
      await start();
      await wait(INTERVAL);
    });

    it('makes 2 lookups at the same time', async () => {
      expect(Object.keys(answers)).toEqual(['v1', 'v2']);
      answers.v2.resolve();
      await wait(SETTLE);
      expect(Object.keys(answers)).toEqual(['v1', 'v2', 'v3']);
    });

    it('plans the next run only when all lookups end', async () => {
      for (const id of VIDEO_IDS.slice(1)) {
        answers[id].resolve();
        await wait(SETTLE);
      }
      await wait(INTERVAL * 10);
      expect(repo.findVideoIdsToLookup).toHaveBeenCalledTimes(1);
      answers.v1.resolve();
      await wait(INTERVAL);
      expect(repo.findVideoIdsToLookup).toHaveBeenCalledTimes(2);
      expect(getSkippedIds(1)).toEqual([]);
    });

    it('drops the waiting lookups after an error, and saves the lookup that already runs', async () => {
      answers.v1.reject(new Error('429'));
      await wait(SETTLE);
      answers.v2.resolve();
      await wait(SETTLE);
      expect(yt.getBasicInfo).toHaveBeenCalledTimes(2);
      expect(repo.setVideoChannel.mock.calls).toEqual([['v2', 'UC1']]);
      expect(service['getDelay']()).toBe(2000);
      await wait(2000);
      expect(getSkippedIds(1)).toEqual(['v1']);
    });

    it('counts two errors in one run as one', async () => {
      answers.v1.reject(new Error('first'));
      answers.v2.reject(new Error('second'));
      await wait(SETTLE);
      expect(service['getDelay']()).toBe(2000);
      expect(service['logger'].warn).toHaveBeenCalledTimes(1);
      expect(service['logger'].warn).toHaveBeenCalledWith(expect.stringContaining('first'));
    });

    it('drops the waiting lookups when the server stops', async () => {
      service.onModuleDestroy();
      answers.v1.resolve();
      answers.v2.resolve();
      await wait(INTERVAL * 10);
      expect(yt.getBasicInfo).toHaveBeenCalledTimes(2);
      expect(jest.getTimerCount()).toBe(0);
    });
  });

  it.each([0, -1])('does not start with the interval %d', async (interval) => {
    config.channelLookupIntervalMs = interval;
    service.onApplicationBootstrap();
    await wait(60000);
    expect(repo.findUnknownChannelIds).not.toHaveBeenCalled();
  });

  it('plans no run after the server stops during a lookup', async () => {
    let finish = (_info: unknown) => { };
    repo.findVideoIdsToLookup.mockResolvedValue(['vid']);
    yt.getBasicInfo.mockReturnValueOnce(new Promise((resolve) => {
      finish = resolve;
    }));
    await start();
    await wait(INTERVAL);
    service.onModuleDestroy();
    finish({ basic_info: { channel_id: 'UC1' } });
    await wait(INTERVAL * 10);
    expect(jest.getTimerCount()).toBe(0);
    expect(yt.getBasicInfo).toHaveBeenCalledTimes(1);
  });
});
