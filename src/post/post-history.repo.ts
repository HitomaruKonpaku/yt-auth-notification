import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { PostHistory } from '../db/post-history.entity';

@Injectable()
export class PostHistoryRepo {
  constructor(
    @InjectRepository(PostHistory)
    private readonly repo: Repository<PostHistory>,
  ) { }

  async findLatest(postId: string, key: string): Promise<PostHistory | null> {
    return this.repo.findOne({
      where: { post_id: postId, key },
      order: { created_at: 'DESC' },
    });
  }

  /**
   * Find the saved versions of a post, oldest first
   * @param postId - The post ID
   * @returns The rows of all keys
   */
  async findByPost(postId: string): Promise<Pick<PostHistory, 'key' | 'created_at' | 'value'>[]> {
    return this.repo.find({
      select: { key: true, created_at: true, value: true },
      where: { post_id: postId },
      order: { created_at: 'ASC' },
    });
  }

  async insert(data: Partial<PostHistory>): Promise<void> {
    await this.repo.insert(data);
  }
}
