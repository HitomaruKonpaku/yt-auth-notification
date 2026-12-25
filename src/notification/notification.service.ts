import { Injectable, Logger } from '@nestjs/common';
import { YTNodes } from 'youtubei.js';
import { getEndpointChannelId } from '../common/link-builder';
import { decodePostParams } from '../common/params-parser';
import { ConfigService } from '../config/config.service';
import { PostRepo } from '../post/post.repo';
import { PostService } from '../post/post.service';
import { SseService } from '../sse/sse.service';
import { VideoRepo } from '../video/video.repo';
import type { NotificationChannel, NotificationLike, NotificationQuery, RawNotification } from './notification.interface';
import { NotificationRepo } from './notification.repo';
import { enrichNotification } from './notification.util';

@Injectable()
export class NotificationService {
  private readonly logger = new Logger(NotificationService.name);

  constructor(
    private readonly repo: NotificationRepo,
    private readonly postRepo: PostRepo,
    private readonly postService: PostService,
    private readonly videoRepo: VideoRepo,
    private readonly sseService: SseService,
    private readonly configService: ConfigService,
  ) { }

  async getNotifications(query: NotificationQuery) {
    return this.repo.findAll(query);
  }

  /**
   * Lists the channels that have notifications.
   *
   * @returns the channels, highest number of notifications first
   */
  async getChannels(): Promise<NotificationChannel[]> {
    return this.repo.findChannels();
  }

  /**
   * Gets one saved notification.
   *
   * @param id - notification ID
   * @returns the notification, or null when it is not saved
   */
  async getNotification(id: string) {
    return this.repo.findById(id);
  }

  async processNotifications(raw: YTNodes.Notification[], ownerId?: string) {
    return this.processItems(raw, ownerId);
  }

  async processRawNotifications(raw: RawNotification[], ownerId?: string) {
    return this.processItems(raw, ownerId);
  }

  private async processItems(raw: RawNotification[], ownerId?: string) {
    const rows: NotificationLike[] = [];
    for (const n of raw) {
      if (!n.notification_id) {
        this.logger.warn('processItems: skipping notification without an id');
        continue;
      }

      const row = this.buildRow(n, ownerId);
      await this.tryParsePost(n, row, ownerId);
      rows.push(row);
    }

    await this.fillVideoChannels(rows);
    return this.persistRows(rows);
  }

  private async fillVideoChannels(rows: NotificationLike[]) {
    const channelIds = await this.videoRepo.findChannelIds(rows.flatMap(row => row.video_id ?? []));
    for (const row of rows) {
      if (row.video_id) {
        row.channel_id ??= channelIds.get(row.video_id);
      }
    }
  }

  private buildRow(n: RawNotification, ownerId?: string): NotificationLike {
    return {
      id: n.notification_id,
      created_at: Date.now(),
      sent_at: Math.trunc(Number(n.notification_id) / 1000),
      owner_id: ownerId,
      channel_id: getEndpointChannelId(n.endpoint?.metadata?.url),
      video_id: n.endpoint?.payload?.videoId,
      post_id: undefined,
      linked_comment_id: n.endpoint?.payload?.linkedCommentId,
      endpoint_url: n.endpoint?.metadata?.url,
      message: n.short_message?.text ?? '',
      thumbnail_url: n.thumbnails?.[0]?.url,
    };
  }

  private async persistRows(rows: NotificationLike[]) {
    const insertedIds = await this.repo.upsertAll(rows as Parameters<NotificationRepo['upsertAll']>[0]);
    const newItems = rows.filter(r => insertedIds.includes(r.id));

    if (newItems.length > 0) {
      this.logger.log(`inserted ${newItems.length} new notification(s)`);
    }

    for (const item of newItems) {
      this.sseService.push('notification.new', {
        item: enrichNotification(item),
      });
    }

    return newItems;
  }

  private async tryParsePost(n: RawNotification, row: NotificationLike, ownerId?: string) {
    if (n.endpoint?.payload?.browseId !== 'FEpost_detail' || !n.endpoint?.payload?.params) {
      return;
    }

    const params = n.endpoint.payload.params;
    const parsed = decodePostParams(params);
    if (!parsed) {
      this.logger.warn(`tryParsePost: failed to decode ${JSON.stringify({ params })}`);
      return;
    }

    this.logger.debug(`tryParsePost: ${JSON.stringify({
      params,
      post_id: parsed.post_id,
      channel_id: parsed.channel_id,
    })}`);

    row.post_id = parsed.post_id;
    row.channel_id = parsed.channel_id;

    try {
      await this.postRepo.upsert({
        id: parsed.post_id,
        channel_id: parsed.channel_id,
        created_at: row.sent_at,
      });
    } catch (err) {
      this.logger.warn('tryParsePost: failed to upsert post', err);
    }

    if (this.configService.getConfig().fetchPost && ownerId) {
      this.postService.registerOwner(parsed.post_id, ownerId);
    }
  }
}
