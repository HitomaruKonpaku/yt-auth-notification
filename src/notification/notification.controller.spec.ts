import { NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { NotificationController } from './notification.controller';
import { NotificationService } from './notification.service';

describe('NotificationController', () => {
  let controller: NotificationController;
  let notificationService: { getNotifications: jest.Mock; getNotification: jest.Mock; getChannels: jest.Mock };

  beforeEach(async () => {
    notificationService = { getNotifications: jest.fn(), getNotification: jest.fn(), getChannels: jest.fn() };
    const module: TestingModule = await Test.createTestingModule({
      controllers: [NotificationController],
      providers: [{ provide: NotificationService, useValue: notificationService }],
    }).compile();
    controller = module.get<NotificationController>(NotificationController);
  });

  it('GET /api/notifications should return paginated JSON', async () => {
    notificationService.getNotifications.mockResolvedValue({
      total: 1, limit: 50, offset: 0,
      items: [{ id: '123', sent_at: 1, video_id: 'vid', message: 'hi' }],
    });

    const result = await controller.getNotifications(50, 0);
    expect(result.total).toBe(1);
    expect(result.items[0]._url).toBeDefined();
  });

  it.each([
    ['1' as const, true],
    ['0' as const, false],
    [undefined, undefined],
  ])('GET /api/notifications should pass the filters with is_post=%s', async (param, isPost) => {
    notificationService.getNotifications.mockResolvedValue({ total: 0, items: [] });
    await controller.getNotifications(1, 0, 'UC1', 'UC2', 'Ugk1', param);
    expect(notificationService.getNotifications).toHaveBeenCalledWith({
      limit: 1, offset: 0, ownerId: 'UC1', channelId: 'UC2', postId: 'Ugk1', isPost,
    });
  });

  it('GET /api/notifications/latest should return newest item', async () => {
    notificationService.getNotifications.mockResolvedValue({
      total: 1, limit: 1, offset: 0,
      items: [{ id: 'latest', sent_at: 1, video_id: null, message: 'newest' }],
    });

    const result = await controller.getLatest();
    expect(result.item!.id).toBe('latest');
  });

  it('GET /api/notifications/latest should return null when empty', async () => {
    notificationService.getNotifications.mockResolvedValue({
      total: 0, limit: 1, offset: 0, items: [],
    });

    const result = await controller.getLatest();
    expect(result.item).toBeNull();
  });

  it('GET /api/notifications/:id should return the notification with its link', async () => {
    notificationService.getNotification.mockResolvedValue({
      id: '123', sent_at: 1, video_id: 'vid', linked_comment_id: 'lc', message: 'hi',
    });

    const result = await controller.getNotification('123');
    expect(notificationService.getNotification).toHaveBeenCalledWith('123');
    expect(result.id).toBe('123');
    expect(result._url).toBe('https://youtube.com/watch?v=vid&lc=lc');
  });

  it('GET /api/notifications/:id should give a 404 for an unknown ID', async () => {
    notificationService.getNotification.mockResolvedValue(null);
    await expect(controller.getNotification('nope')).rejects.toThrow(NotFoundException);
  });

  it('GET /api/notifications/channels should return the channels with a total', async () => {
    const channels = [{ id: 'UC1', name: 'One', count: 2 }];
    notificationService.getChannels.mockResolvedValue(channels);
    await expect(controller.getChannels()).resolves.toEqual({ total: 1, items: channels });
  });

  it.each([
    'getLatest',
    'getChannels',
  ])('should register the route of %s before the :id route', (name) => {
    const names = Object.getOwnPropertyNames(NotificationController.prototype);
    expect(names).toContain(name);
    expect(names.indexOf(name)).toBeLessThan(names.indexOf('getNotification'));
  });
});
