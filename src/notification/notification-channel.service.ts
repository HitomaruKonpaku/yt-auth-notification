import { Injectable, Logger, OnApplicationBootstrap, OnModuleDestroy } from '@nestjs/common';
import Bottleneck from 'bottleneck';
import { ChannelService } from '../channel/channel.service';
import { parseWatchPage, WatchPageVideo } from '../common/watch-page-parser';
import { ConfigService } from '../config/config.service';
import type { Video } from '../db/video.entity';
import { VideoRepo } from '../video/video.repo';
import { YTProvider } from '../youtube/yt.provider';
import { NotificationRepo } from './notification.repo';

/** The error of youtubei.js for the status `ERROR`, for example for a deleted video. */
const VIDEO_UNAVAILABLE_MESSAGE = 'This video is unavailable';

/**
 * Finds the channel of the notifications that have a video, and saves the video.
 * Each run reads a batch from the database and looks up some items at the same time, in the `video` table first, then on YouTube.
 * The next run is planned only when the current one ends, so two runs never overlap.
 */
@Injectable()
export class NotificationChannelService implements OnApplicationBootstrap, OnModuleDestroy {
  private readonly logger = new Logger(NotificationChannelService.name);
  /** Channels and videos that are not asked again before a restart. */
  private readonly skippedChannelIds = new Set<string>();
  private readonly skippedVideoIds = new Set<string>();
  private readonly limiter: Bottleneck;

  private timer?: NodeJS.Timeout;
  private isStopped = false;
  private errorCount = 0;

  constructor(
    private readonly repo: NotificationRepo,
    private readonly videoRepo: VideoRepo,
    private readonly channelService: ChannelService,
    private readonly ytProvider: YTProvider,
    private readonly configService: ConfigService,
  ) {
    this.limiter = new Bottleneck({ maxConcurrent: this.configService.getConfig().channelLookupConcurrent });
  }

  onApplicationBootstrap(): void {
    const { channelLookupIntervalMs, channelLookupBatchSize, channelLookupConcurrent } = this.configService.getConfig();
    const intervalMs = channelLookupIntervalMs!;
    if (intervalMs <= 0) {
      this.logger.log('Channel lookup disabled (interval <= 0)');
      return;
    }

    this.logger.log(`Channel lookup started with interval ${intervalMs}ms, batch size ${channelLookupBatchSize}, concurrent ${channelLookupConcurrent}`);
    this.scheduleNext();
  }

  onModuleDestroy(): void {
    this.isStopped = true;
    clearTimeout(this.timer);
  }

  /** Makes one run: looks up a batch of channels and videos that are not saved. An error ends the run. */
  async tick(): Promise<void> {
    let firstError: Error | undefined;

    const runLookup = async (lookup: () => Promise<void>) => {
      if (firstError || this.isStopped) {
        return;
      }
      try {
        await lookup();
      } catch (err) {
        firstError ??= err as Error;
      }
    };

    try {
      const lookups = await this.findLookups();
      if (!lookups.length) {
        return;
      }
      await Promise.all(lookups.map((lookup) => this.limiter.schedule(() => runLookup(lookup))));
    } catch (err) {
      firstError = err as Error;
    }

    if (!firstError) {
      this.errorCount = 0;
      return;
    }
    this.errorCount++;
    this.logger.warn(`Channel lookup failed, next try in ${this.getDelay()}ms: ${firstError.message}`);
  }

  private scheduleNext(): void {
    if (this.isStopped) {
      return;
    }

    this.timer = setTimeout(async () => {
      await this.tick();
      this.scheduleNext();
    }, this.getDelay());
  }

  /**
   * Reads the next batch: channels that are not saved, then videos in the places that are left.
   *
   * @returns one function for each lookup
   */
  private async findLookups(): Promise<(() => Promise<void>)[]> {
    const batchSize = this.configService.getConfig().channelLookupBatchSize!;
    const channelIds = await this.repo.findUnknownChannelIds([...this.skippedChannelIds], batchSize);
    const channelLookups = channelIds.map((id) => () => this.lookupChannel(id));
    if (channelIds.length >= batchSize) {
      return channelLookups;
    }

    const videoIds = await this.repo.findVideoIdsToLookup([...this.skippedVideoIds], batchSize - channelIds.length);
    return [
      ...channelLookups,
      ...videoIds.map((id) => () => this.lookupVideo(id)),
    ];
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
    this.logger.debug(`lookupChannel: ${channelId}`);
  }

  private async lookupVideo(videoId: string): Promise<void> {
    // Skipped until it succeeds, so that a bad video cannot block the others
    this.skippedVideoIds.add(videoId);
    let video: Partial<Video> | null | undefined = await this.videoRepo.findById(videoId);
    if (!video) {
      video = await this.fetchVideo(videoId);
    }
    if (!video) {
      this.logger.debug(`lookupVideo: no clear answer for ${videoId}, skipped until a restart`);
      return;
    }

    const channelId = video.channel_id;
    if (channelId) {
      await this.repo.setVideoChannel(videoId, channelId);
    }
    this.skippedVideoIds.delete(videoId);
    this.logger.debug(`lookupVideo: ${videoId} -> ${channelId}`);
  }

  /**
   * Gets a video from YouTube and saves it. A deleted or private video is saved without a channel.
   *
   * @param videoId - video ID
   * @returns the saved video, or undefined when it is not clear if the video is gone
   */
  private async fetchVideo(videoId: string): Promise<Partial<Video> | undefined> {
    const info = await this.getVideoInfo(videoId);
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
    return video;
  }

  /**
   * Asks YouTube for a video. Uses the watch page when the first answer is not clear, for example when YouTube asks to sign in.
   *
   * @param videoId - video ID
   * @returns the video data, empty for a deleted or private video, or undefined when it is not clear if the video is gone
   * @throws if YouTube blocks the requests
   */
  private async getVideoInfo(videoId: string): Promise<(WatchPageVideo & { publish_date?: string }) | undefined> {
    const yt = await this.ytProvider.initAnonymousYt();
    let status: { status?: string; reason?: string } | undefined;
    try {
      const { basic_info: info, playability_status: playabilityStatus } = await yt.getBasicInfo(videoId);
      if (info.channel_id) {
        return info as WatchPageVideo & { publish_date?: string };
      }
      status = playabilityStatus;
    } catch (err) {
      if ((err as Error).message !== VIDEO_UNAVAILABLE_MESSAGE) {
        throw err;
      }
      status = (err as { info?: typeof status }).info;
    }

    const reason = status?.reason ?? '';
    // YouTube also uses the status of a deleted video when it limits the requests
    if (!/try again/i.test(reason) && (status?.status === 'ERROR' || /private/i.test(reason))) {
      this.logger.log(`Video ${videoId} is gone: ${status?.status} ${reason}`);
      return {};
    }

    const response = await yt.actions.execute('/next', { videoId });
    const page = parseWatchPage(response.data);
    if (!page) {
      this.ytProvider.resetAnonymousYt();
      throw new Error(`No video data for ${videoId}: ${status?.status} ${reason}`);
    }
    // The watch page does not tell why there is no channel, so such a video is not saved as gone
    return page.channel_id ? page : undefined;
  }
}
