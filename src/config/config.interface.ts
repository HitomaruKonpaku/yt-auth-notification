export interface DiscordWebhookConfig {
  url?: string;
  msg?: string;
  /**
   * Append the notification message after `msg` in `content`,
   * so phone OS notifications can show and read it (they ignore embeds).
   * @default false
   */
  withContent?: boolean;
}

/** Settings of the server, the polling and the sessions. */
export interface CommonConfig {
  /**
   * Whether to poll YouTube for notifications.
   * When false, the server only serves the API and web UI from the saved data.
   * @default true
   */
  polling?: boolean;

  /**
   * Polling interval in seconds.
   * @default 60
   */
  interval?: number;

  /**
   * Maximum exponential backoff cap in milliseconds.
   * @default 1800000 (30 minutes)
   */
  maxBackoffMs?: number;

  /**
   * SSE keepalive ping interval in milliseconds.
   * @default 30000
   */
  sseKeepaliveMs?: number;

  /**
   * Number of retries per channel during account initialization.
   * @default 3
   */
  accountInitRetries?: number;

  /**
   * Interval in milliseconds between session health checks.
   * Calls yt.account.getInfo() on the selected account.
   * 0 or negative disables.
   * @default 1800000 (30 minutes)
   */
  healthCheckIntervalMs?: number;
}

/** Settings of the channel lookup. */
export interface ChannelConfig {
  /**
   * Wait time in milliseconds between two runs that look up the channel of notifications.
   * Also runs when polling is false.
   * 0 or negative disables.
   * @default 10000
   */
  channelLookupIntervalMs?: number;

  /**
   * The most channels and videos that one run reads from the database. At least 1.
   * @default 10
   */
  channelLookupBatchSize?: number;

  /**
   * The most lookups at the same time. At least 1.
   * Each lookup is one or two YouTube requests without the login.
   * @default 1
   */
  channelLookupConcurrent?: number;
}

/** Settings of the posts. */
export interface PostConfig {
  /**
   * Whether to fetch full post content (text + attachments) via Innertube.
   * @default false
   */
  fetchPost?: boolean;

  /**
   * Minimum age in milliseconds before a post is eligible for re-fetch.
   * Only applies when fetchPost is enabled.
   * @default 1800000 (30 minutes)
   */
  postFetchMinAgeMs?: number;
}

/** All settings. The groups are only in the code, the keys in the YAML file have one level. */
export interface AppConfig extends CommonConfig, ChannelConfig, PostConfig {
  webhooks?: {
    discord?: DiscordWebhookConfig[];
  };
}
