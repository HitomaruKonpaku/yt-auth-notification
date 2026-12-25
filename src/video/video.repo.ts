import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, IsNull, Not, Repository } from 'typeorm';
import { Video } from '../db/video.entity';

@Injectable()
export class VideoRepo {
  constructor(
    @InjectRepository(Video)
    private readonly repo: Repository<Video>,
  ) { }

  /**
   * Finds one video.
   *
   * @param id - video ID
   * @returns the video, or null when it is not saved
   */
  async findById(id: string): Promise<Video | null> {
    return this.repo.findOne({ where: { id } });
  }

  /**
   * Finds the channels of saved videos.
   *
   * @param ids - video IDs
   * @returns the channel ID of each video that is saved with a channel
   */
  async findChannelIds(ids: string[]): Promise<Map<string, string>> {
    const rows = await this.repo.find({ select: { id: true, channel_id: true }, where: { id: In(ids), channel_id: Not(IsNull()) } });
    return new Map(rows.map(row => [row.id, row.channel_id!]));
  }

  /**
   * Saves a new video.
   *
   * @param video - the video, not saved before
   */
  async insert(video: Partial<Video>): Promise<void> {
    await this.repo.insert(video);
  }
}
