import { Injectable, Logger } from '@nestjs/common';
import { Innertube, Log, Types } from 'youtubei.js';
import { CookieService } from './cookie.service';

// Available levels: NONE, ERROR, WARNING, INFO, DEBUG
Log.setLevel(Log.Level.NONE);

@Injectable()
export class YTProvider {
  private readonly logger = new Logger(YTProvider.name);
  private readonly yts = new Map<string, Innertube>();
  /** Saved while it is created, so that calls at the same time share it. */
  private anonymousYt?: Promise<Innertube>;

  constructor(private readonly cookieService: CookieService) {
    this.cookieService.on('changed', () => {
      this.logger.log('Cookie file changed, invalidating all Innertube sessions');
      this.yts.clear();
    });
  }

  getYt(channelId: string): Innertube | undefined {
    return this.yts.get(channelId);
  }

  setYt(channelId: string, yt: Innertube): void {
    this.yts.set(channelId, yt);
  }

  deleteYt(channelId: string): void {
    this.yts.delete(channelId);
  }

  async initYt(channelId: string, pageId?: string): Promise<Innertube> {
    const existing = this.yts.get(channelId);
    if (existing) {
      return existing;
    }

    const cookie = this.cookieService.getCookieString();
    const opts: Types.InnerTubeConfig = { cookie };
    if (pageId) {
      opts.on_behalf_of_user = pageId;
    }

    this.logger.debug(`initYt: creating session for channel ${channelId}, pageId=${pageId ?? 'none'}`);
    const yt = await Innertube.create(opts);
    this.yts.set(channelId, yt);
    this.logger.log(`initYt: session created for channel ${channelId}${pageId ? ' (inactive)' : ' (active)'}`);
    return yt;
  }

  /**
   * Gets the session without the login, for public data. It cannot play videos.
   *
   * @returns the session, always the same one
   */
  async initAnonymousYt(): Promise<Innertube> {
    this.anonymousYt ??= Innertube.create({ retrieve_player: false }).catch((err) => {
      this.resetAnonymousYt();
      throw err;
    });
    return this.anonymousYt;
  }

  /** Drops the session without login, so that the next lookup makes a new one. */
  resetAnonymousYt(): void {
    this.anonymousYt = undefined;
  }
}
