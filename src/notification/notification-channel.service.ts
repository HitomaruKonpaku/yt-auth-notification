import { Injectable, Logger, OnApplicationBootstrap, OnModuleDestroy } from '@nestjs/common';
import { ChannelService } from '../channel/channel.service';
import { ConfigService } from '../config/config.service';
import type { Video } from '../db/video.entity';
import { VideoRepo } from '../video/video.repo';
import { YTProvider } from '../youtube/yt.provider';
import { NotificationRepo } from './notification.repo';

/** The error of youtubei.js for a deleted or private video. */
const VIDEO_UNAVAILABLE_MESSAGE = 'This video is unavailable';

/**
 * Finds the channel of the notifications that have a video, and saves the video.
 * Each run makes some lookups one after another, in the `video` table first, then on YouTube. The next run is planned only when the current one ends, so two lookups never overlap.
 */
@Injectable()
export class NotificationChannelService implements OnApplicationBootstrap, OnModuleDestroy {
  private readonly logger = new Logger(NotificationChannelService.name);
  /** Channels and videos that are not asked again before a restart. */
  private readonly skippedChannelIds = new Set<string>();
  private readonly skippedVideoIds = new Set<string>();

  private timer?: NodeJS.Timeout;
  private isStopped = false;
  private errorCount = 0;

  constructor(
    private readonly repo: NotificationRepo,
    private readonly videoRepo: VideoRepo,
    private readonly channelService: ChannelService,
    private readonly ytProvider: YTProvider,
    private readonly configService: ConfigService,
  ) { }

  onApplicationBootstrap(): void {
    const { channelLookupIntervalMs, channelLookupBatchSize } = this.configService.getConfig();
    const intervalMs = channelLookupIntervalMs!;
    if (intervalMs <= 0) {
      this.logger.log('Channel lookup disabled (interval <= 0)');
      return;
    }

    this.logger.log(`Channel lookup started with interval ${intervalMs}ms, up to ${channelLookupBatchSize} lookups each`);
    this.scheduleNext();
  }

  onModuleDestroy(): void {
    this.isStopped = true;
    clearTimeout(this.timer);
  }

  /**
   * Makes one lookup: a channel that is not saved, or else a video that is not saved.
   *
   * @returns false after an error or when there is nothing to do
   */
  async tick(): Promise<boolean> {
    try {
      const channelId = await this.repo.findUnknownChannelId([...this.skippedChannelIds]);
      if (channelId) {
        await this.lookupChannel(channelId);
        return true;
      }

      const videoId = await this.repo.findVideoIdToLookup([...this.skippedVideoIds]);
      if (!videoId) {
        return false;
      }
      await this.lookupVideo(videoId);
      return true;
    } catch (err) {
      this.errorCount++;
      this.logger.warn(`Channel lookup failed, next try in ${this.getDelay()}ms: ${(err as Error).message}`);
      return false;
    }
  }

  private scheduleNext(): void {
    if (this.isStopped) {
      return;
    }

    this.timer = setTimeout(async () => {
      await this.runBatch();
      this.scheduleNext();
    }, this.getDelay());
  }

  private async runBatch(): Promise<void> {
    const { channelLookupBatchSize } = this.configService.getConfig();
    for (let index = 0; index < channelLookupBatchSize! && !this.isStopped; index++) {
      if (!await this.tick()) {
        return;
      }
    }
  }

  private getDelay(): number {
    const { channelLookupIntervalMs, maxBackoffMs } = this.configService.getConfig();
    if (this.errorCount === 0) {
      return channelLookupIntervalMs!;
    }
    return Math.max(channelLookupIntervalMs!, Math.min(channelLookupIntervalMs! * 2 ** this.errorCount, maxBackoffMs!));
  }

  private async lookupChannel(channelId: string): Promise<void> {
    this.skippedChannelIds.add(channelId);
    const yt = await this.ytProvider.initAnonymousYt();
    await this.channelService.fetchChannel(yt, channelId);
    this.errorCount = 0;
    this.logger.debug(`lookupChannel: ${channelId}`);
  }

  private async lookupVideo(videoId: string): Promise<void> {
    // Skipped until it succeeds, so that a bad video cannot block the others
    this.skippedVideoIds.add(videoId);
    const channelId = (await this.videoRepo.findById(videoId))?.channel_id ?? await this.fetchVideo(videoId);
    if (!channelId) {
      this.logger.debug(`lookupVideo: no channel for ${videoId}`);
      return;
    }

    await this.repo.setVideoChannel(videoId, channelId);
    this.skippedVideoIds.delete(videoId);
    this.logger.debug(`lookupVideo: ${videoId} -> ${channelId}`);
  }

  /**
   * Gets a video from YouTube and saves it.
   *
   * @param videoId - video ID
   * @returns the channel ID, or undefined when YouTube does not give the video
   */
  private async fetchVideo(videoId: string): Promise<string | undefined> {
    const info = await this.getBasicInfo(videoId);
    this.errorCount = 0;
    if (!info) {
      return undefined;
    }

    const now = Date.now();
    const video: Partial<Video> = {
      id: videoId,
      created_at: now,
      channel_id: info.channel_id,
      fetched_at: now,
      published_at: Date.parse(info.publish_date ?? '') || undefined,
      title: info.title,
    };
    await this.videoRepo.insert(video);
    return video.channel_id;
  }

  /**
   * Asks YouTube for a video.
   *
   * @param videoId - video ID
   * @returns the video data with a channel, or undefined for a deleted or private video
   * @throws if YouTube blocks the request
   */
  private async getBasicInfo(videoId: string) {
    const yt = await this.ytProvider.initAnonymousYt();
    try {
      const { basic_info: info, playability_status: status } = await yt.getBasicInfo(videoId);
      if (info.channel_id) {
        return info;
      }
      if (status?.status === 'UNPLAYABLE' || /private/i.test(status?.reason ?? '')) {
        return undefined;
      }
      // YouTube can block a session without an error, for example with a request to sign in
      this.ytProvider.resetAnonymousYt();
      throw new Error(`No video data for ${videoId}: ${status?.status} ${status?.reason}`);
    } catch (err) {
      if ((err as Error).message === VIDEO_UNAVAILABLE_MESSAGE) {
        return undefined;
      }
      throw err;
    }
  }
}
