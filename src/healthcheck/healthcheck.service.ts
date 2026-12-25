import { Inject, Injectable, Logger, OnModuleInit, forwardRef } from '@nestjs/common';
import { SchedulerRegistry } from '@nestjs/schedule';
import { DateTime } from 'luxon';
import { AccountService } from '../account/account.service';
import { ConfigService } from '../config/config.service';
import { SseService } from '../sse/sse.service';
import { YTProvider } from '../youtube/yt.provider';
import { SessionStatusDto } from './dto/healthcheck.dto';

@Injectable()
export class HealthCheckService implements OnModuleInit {
  private readonly logger = new Logger(HealthCheckService.name);

  /** When the app first detected that the session expired, `undefined` while the session is valid. */
  expiredAt?: number;

  constructor(
    private readonly schedulerRegistry: SchedulerRegistry,
    private readonly configService: ConfigService,
    @Inject(forwardRef(() => AccountService))
    private readonly accountService: AccountService,
    private readonly ytProvider: YTProvider,
    private readonly sseService: SseService,
  ) { }

  getSessionStatus(): SessionStatusDto {
    return {
      expired: this.expiredAt !== undefined,
      expired_at: this.expiredAt,
    };
  }

  markSessionValid(): void {
    this.expiredAt = undefined;
  }

  /** Marks the session as expired. The next calls keep the time of the first one, until the session is valid again. */
  markSessionExpired(): void {
    this.expiredAt ??= Date.now();
    const time = DateTime.fromMillis(this.expiredAt).toFormat('yyyy-MM-dd HH:mm:ss');
    this.logger.warn(`Cookie expired, first detected at ${time}`);
    this.sseService.push('session.expired', { expired_at: this.expiredAt });
  }

  onModuleInit(): void {
    const intervalMs = this.configService.getConfig().healthCheckIntervalMs!;
    if (intervalMs <= 0) {
      this.logger.log('Health check disabled (interval <= 0)');
      return;
    }

    const interval = setInterval(() => this.tick(), intervalMs);
    this.schedulerRegistry.addInterval('health-check', interval);
    this.logger.log(`Health check started with interval ${intervalMs}ms`);
  }

  // ponytail: public for testability — setInterval callback extracts poorly from Node timers
  async tick(): Promise<void> {
    const account = this.accountService.getAccounts().find(a => a.is_selected);
    if (!account) {
      this.logger.debug('Health check: no selected account, skipping');
      return;
    }

    const yt = this.ytProvider.getYt(account.id);
    if (!yt) {
      this.logger.debug('Health check: no cached session for selected account, skipping');
      return;
    }

    try {
      await yt.account.getInfo();
      this.markSessionValid();
      this.logger.debug('Health check: session OK');
    } catch (err) {
      const e = err as { version?: unknown; message?: unknown } | undefined;
      if (e?.version && e?.message === 'Page contents not found') {
        this.markSessionExpired();
      } else {
        this.logger.warn('Health check: getInfo failed with unexpected error', err);
      }
    }
  }
}
