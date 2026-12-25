import { Test, TestingModule } from '@nestjs/testing';
import { NotificationRepo } from './notification.repo';
import { getRepositoryToken } from '@nestjs/typeorm';
import { IsNull, Not } from 'typeorm';
import { Notification } from '../db/notification.entity';

describe('NotificationRepo', () => {
  let repo: NotificationRepo;
  let mockRepo: any;

  beforeEach(async () => {
    mockRepo = {
      findAndCount: jest.fn(),
      find: jest.fn(),
      upsert: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        NotificationRepo,
        { provide: getRepositoryToken(Notification), useValue: mockRepo },
      ],
    }).compile();

    repo = module.get<NotificationRepo>(NotificationRepo);
  });

  it('should find one notification by ID', async () => {
    const row = { id: '123' };
    mockRepo.findOne = jest.fn().mockResolvedValue(row);
    await expect(repo.findById('123')).resolves.toBe(row);
    expect(mockRepo.findOne).toHaveBeenCalledWith({ where: { id: '123' } });
  });

  it('should find all with total count ordered by sent_at desc', async () => {
    const items = [{ id: '2' }, { id: '1' }];
    mockRepo.findAndCount.mockResolvedValue([items, 2]);
    const result = await repo.findAll({ limit: 10, offset: 0 });
    expect(result).toEqual({ total: 2, items });
    expect(mockRepo.findAndCount).toHaveBeenCalledWith({
      where: {},
      order: { sent_at: 'DESC' },
      skip: 0,
      take: 10,
    });
  });

  it('should filter by owner and post', async () => {
    mockRepo.findAndCount.mockResolvedValue([[], 0]);
    await repo.findAll({ limit: 1, offset: 0, channelId: 'UC1', postId: 'Ugk1' });
    expect(mockRepo.findAndCount).toHaveBeenCalledWith(
      expect.objectContaining({ where: { owner_id: 'UC1', post_id: 'Ugk1' } }),
    );
  });

  it.each([
    [true, Not(IsNull())],
    [false, IsNull()],
  ])('should filter by isPost %s', async (isPost, expected) => {
    mockRepo.findAndCount.mockResolvedValue([[], 0]);
    await repo.findAll({ limit: 1, offset: 0, isPost });
    expect(mockRepo.findAndCount.mock.calls[0][0].where).toEqual({ post_id: expected });
  });

  it('should find existing IDs in bulk', async () => {
    mockRepo.find.mockResolvedValue([{ id: 'a' }, { id: 'c' }]);
    const result = await repo.findExistingIds(['a', 'b', 'c']);
    expect(result).toEqual(new Set(['a', 'c']));
    expect(mockRepo.find).toHaveBeenCalledWith({ select: { id: true }, where: { id: expect.any(Object) } });
  });

  it('should return empty set for empty input', async () => {
    const result = await repo.findExistingIds([]);
    expect(result).toEqual(new Set());
    expect(mockRepo.find).not.toHaveBeenCalled();
  });

  it('should upsert all rows and return only new IDs', async () => {
    mockRepo.find.mockResolvedValue([{ id: 'a' }]); // 'a' exists, 'b' is new

    const result = await repo.upsertAll([
      { id: 'a', created_at: 1, sent_at: 1, message: 'old' } as any,
      { id: 'b', created_at: 2, sent_at: 2, message: 'new' } as any,
    ]);

    expect(result).toEqual(['b']); // only 'b' is new
    expect(mockRepo.find).toHaveBeenCalledTimes(1);
    expect(mockRepo.upsert).toHaveBeenCalledTimes(1);
    expect(mockRepo.upsert).toHaveBeenCalledWith(expect.any(Array), {
      conflictPaths: ['id'],
      skipUpdateIfNoValuesChanged: true,
    });
  });

  it('should return all IDs as new when no existing rows', async () => {
    mockRepo.find.mockResolvedValue([]);
    const result = await repo.upsertAll([
      { id: 'x', created_at: 1, sent_at: 1, message: '' } as any,
      { id: 'y', created_at: 2, sent_at: 2, message: '' } as any,
    ]);
    expect(result).toEqual(['x', 'y']);
  });

  it('should return empty array for empty input', async () => {
    const result = await repo.upsertAll([]);
    expect(result).toEqual([]);
    expect(mockRepo.find).not.toHaveBeenCalled();
    expect(mockRepo.upsert).not.toHaveBeenCalled();
  });
});
