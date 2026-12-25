import { NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { ChannelService } from '../channel/channel.service';
import { PostController } from './post.controller';
import { PostHistoryRepo } from './post-history.repo';
import { PostRepo } from './post.repo';
import { PostService } from './post.service';

describe('PostController', () => {
  let controller: PostController;
  let repo: { findById: jest.Mock };
  let channelService: { findById: jest.Mock };
  let historyRepo: { findByPost: jest.Mock };

  beforeEach(async () => {
    repo = { findById: jest.fn().mockResolvedValue({ id: 'Ugk1', channel_id: 'UC1' }) };
    channelService = { findById: jest.fn().mockResolvedValue(null) };
    historyRepo = { findByPost: jest.fn().mockResolvedValue([]) };
    const module: TestingModule = await Test.createTestingModule({
      controllers: [PostController],
      providers: [
        { provide: PostRepo, useValue: repo },
        { provide: PostService, useValue: {} },
        { provide: ChannelService, useValue: channelService },
        { provide: PostHistoryRepo, useValue: historyRepo },
      ],
    }).compile();
    controller = module.get<PostController>(PostController);
  });

  it('GET /api/posts/:id should include the channel', async () => {
    channelService.findById.mockResolvedValue({ id: 'UC1', name: 'A' });
    const result = await controller.getPost('Ugk1');
    expect(result).toEqual({ id: 'Ugk1', channel_id: 'UC1', channel: { id: 'UC1', name: 'A' }, history: [] });
    expect(channelService.findById).toHaveBeenCalledWith('UC1');
  });

  it('GET /api/posts/:id should work without a known channel', async () => {
    const result = await controller.getPost('Ugk1');
    expect(result.id).toBe('Ugk1');
    expect(result.channel).toBeUndefined();
  });

  it('GET /api/posts/:id should include the history', async () => {
    const history = [
      { key: 'content', created_at: 1, value: { text: 'a' } },
    ];
    historyRepo.findByPost.mockResolvedValue(history);
    const result = await controller.getPost('Ugk1');
    expect(result.history).toEqual(history);
    expect(historyRepo.findByPost).toHaveBeenCalledWith('Ugk1');
  });

  it('GET /api/posts/:id should throw for an unknown post', async () => {
    repo.findById.mockResolvedValue(null);
    await expect(controller.getPost('nope')).rejects.toThrow(NotFoundException);
  });
});
