export interface NotificationItem {
  id: string;
  created_at?: number;
  updated_at?: number;
  sent_at: number;
  owner_id: string | null;
  channel_id: string | null;
  video_id: string | null;
  post_id: string | null;
  linked_comment_id?: string;
  endpoint_url?: string;
  message: string;
  thumbnail_url: string | null;
  _url: string | null;
}

export interface NotificationsResponse {
  total: number;
  items: NotificationItem[];
}

export interface NotificationChannel {
  id: string;
  handle: string | null;
  name: string | null;
  thumbnail_url: string | null;
  count: number;
}

export interface NotificationChannelsResponse {
  total: number;
  items: NotificationChannel[];
}

export interface NotificationFilter {
  /** Account that received the notification, `null` for all */
  ownerId: string | null;
  /** Channel that the notification is about, `null` for all */
  channelId: string | null;
  /** `true`: only posts, `false`: no posts, `undefined`: all */
  isPost?: boolean;
}
