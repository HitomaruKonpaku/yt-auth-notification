import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { And, FindOptionsWhere, In, IsNull, Not, Repository } from 'typeorm';
import type { PaginatedResult } from '../common/pagination';
import { Channel } from '../db/channel.entity';
import { Notification } from '../db/notification.entity';
import { Video } from '../db/video.entity';
import type { NotificationChannel, NotificationQuery } from './notification.interface';

@Injectable()
export class NotificationRepo {
  constructor(
    @InjectRepository(Notification)
    private readonly repo: Repository<Notification>,
  ) { }

  async findAll(opts: NotificationQuery): Promise<PaginatedResult<Notification>> {
    const where: FindOptionsWhere<Notification> = {};
    if (opts.ownerId) {
      where.owner_id = opts.ownerId;
    }
    if (opts.channelId) {
      where.channel_id = opts.channelId;
    }
    if (opts.isPost !== undefined) {
      where.post_id = opts.isPost ? Not(IsNull()) : IsNull();
    }
    if (opts.postId) {
      where.post_id = opts.postId;
    }
    const [items, total] = await this.repo.findAndCount({
      where,
      order: { sent_at: 'DESC' },
      skip: opts.offset,
      take: opts.limit,
    });
    return { total, items };
  }

  /**
   * Finds one notification.
   *
   * @param id - notification ID
   * @returns the notification, or null when it is not saved
   */
  async findById(id: string): Promise<Notification | null> {
    return this.repo.findOne({ where: { id } });
  }

  /**
   * Lists the channels that have notifications.
   *
   * @returns the channels, highest number of notifications first
   */
  async findChannels(): Promise<NotificationChannel[]> {
    return this.repo.createQueryBuilder('notification')
      .leftJoin(Channel, 'channel', 'channel.id = notification.channel_id')
      .select('notification.channel_id', 'id')
      .addSelect('channel.handle', 'handle')
      .addSelect('channel.name', 'name')
      .addSelect('channel.thumbnail_url', 'thumbnail_url')
      .addSelect('COUNT(*)', 'count')
      .where('notification.channel_id IS NOT NULL')
      .groupBy('notification.channel_id')
      .orderBy('count', 'DESC')
      .getRawMany();
  }

  /**
   * Finds a channel that has notifications, but is not in the `channel` table.
   *
   * @param skippedIds - channel IDs to ignore
   * @returns the channel ID, or undefined when all channels are saved
   */
  async findUnknownChannelId(skippedIds: string[]): Promise<string | undefined> {
    const row = await this.repo.createQueryBuilder('notification')
      .leftJoin(Channel, 'channel', 'channel.id = notification.channel_id')
      .select('notification.channel_id', 'id')
      .where({ channel_id: And(Not(IsNull()), Not(In(skippedIds))) })
      .andWhere('channel.id IS NULL')
      .limit(1)
      .getRawOne();
    return row?.id;
  }

  /**
   * Finds the newest video that is not in the `video` table, or whose notification has no channel.
   *
   * @param skippedIds - video IDs to ignore
   * @returns the video ID, or undefined when there is none
   */
  async findVideoIdToLookup(skippedIds: string[]): Promise<string | undefined> {
    const row = await this.repo.createQueryBuilder('notification')
      .leftJoin(Video, 'video', 'video.id = notification.video_id')
      .select('notification.video_id', 'id')
      .where({ video_id: And(Not(IsNull()), Not(In(skippedIds))) })
      .andWhere('(video.id IS NULL OR notification.channel_id IS NULL)')
      .orderBy('notification.sent_at', 'DESC')
      .limit(1)
      .getRawOne();
    return row?.id;
  }

  /**
   * Saves the channel of a video on all its notifications that have no channel.
   *
   * @param videoId - video ID
   * @param channelId - channel ID
   */
  async setVideoChannel(videoId: string, channelId: string): Promise<void> {
    await this.repo.update({ video_id: videoId, channel_id: IsNull() }, { channel_id: channelId });
  }

  async upsertAll(rows: Partial<Notification>[]): Promise<string[]> {
    if (rows.length === 0) {
      return [];
    }

    const ids = rows.map(r => r.id!);
    const existingRows = await this.repo.find({ select: { id: true, channel_id: true }, where: { id: In(ids) } });
    const channelIds = new Map(existingRows.map(r => [r.id, r.channel_id]));

    // TypeORM writes NULL for a missing value when a different row of the batch has the column
    const values = rows.map(r => ({ ...r, channel_id: r.channel_id ?? channelIds.get(r.id!) }));
    await this.repo.upsert(values, {
      conflictPaths: ['id'],
      skipUpdateIfNoValuesChanged: true,
    });

    return ids.filter(id => !channelIds.has(id));
  }
}
