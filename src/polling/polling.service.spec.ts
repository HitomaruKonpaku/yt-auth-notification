import { Test } from '@nestjs/testing';
import { AccountService } from '../account/account.service';
import { ConfigService } from '../config/config.service';
import { DiscordService } from '../discord/discord.service';
import type { NotificationLike } from '../notification/notification.interface';
import { NotificationService } from '../notification/notification.service';
import { PostService } from '../post/post.service';
import { YTProvider } from '../youtube/yt.provider';
import { PollingService } from './polling.service';

describe('PollingService', () => {
  const now = 1_798_214_000_000;
  const day = 24 * 60 * 60 * 1000;
  let service: PollingService;
  let discordService: { relayNotification: jest.Mock };
  let notificationService: { processRawNotifications: jest.Mock };

  const makeNotification = (id: string, age: number) => ({ id, sent_at: now - age, message: '' }) as NotificationLike;

  beforeEach(async () => {
    jest.spyOn(Date, 'now').mockReturnValue(now);
    discordService = { relayNotification: jest.fn().mockResolvedValue(undefined) };
    notificationService = { processRawNotifications: jest.fn() };
    const module = await Test.createTestingModule({
      providers: [
        PollingService,
        { provide: ConfigService, useValue: {} },
        { provide: YTProvider, useValue: { initYt: jest.fn().mockResolvedValue({}) } },
        { provide: AccountService, useValue: { getAccount: jest.fn().mockReturnValue({ id: 'UC1' }) } },
        { provide: NotificationService, useValue: notificationService },
        { provide: PostService, useValue: {} },
        { provide: DiscordService, useValue: discordService },
      ],
    }).compile();
    service = module.get(PollingService);
    jest.spyOn(service as any, 'fetchNotifications').mockResolvedValue([]);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  const getSentIds = async (items: NotificationLike[]) => {
    notificationService.processRawNotifications.mockResolvedValue(items);
    await (service as any).pollChannelNew('UC1');
    return discordService.relayNotification.mock.calls.map(([item]) => item.id);
  };

  it('does not send new notifications older than 24 hours to Discord', async () => {
    expect(await getSentIds([
      makeNotification('now', 0),
      makeNotification('limit', day),
      makeNotification('old', day + 1),
      makeNotification('month', 30 * day),
    ])).toEqual(['now', 'limit']);
  });

  it('writes one log line for all skipped notifications', async () => {
    const log = jest.spyOn((service as any).logger, 'log');
    await getSentIds([makeNotification('a', 2 * day), makeNotification('b', 3 * day)]);
    expect(log).toHaveBeenCalledWith('[UC1] Not sent to Discord: 2 notification(s) older than 24 hours');
  });

  it('writes no skip line when all are recent', async () => {
    const log = jest.spyOn((service as any).logger, 'log');
    await getSentIds([makeNotification('a', 0)]);
    expect(log).not.toHaveBeenCalledWith(expect.stringContaining('Not sent'));
  });
});
