import { notifyApiError } from './error';
import type { VideoOverlay } from './utils/video.util';

export interface Account {
  id: string;
  handle: string;
  name: string;
  thumbnail_url: string | null;
}

export interface NotificationItem {
  id: string;
  created_at?: number;
  updated_at?: number;
  sent_at: number;
  owner_id: string | null;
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

export interface AccountsResponse {
  total: number;
  items: Account[];
}

export interface PostText {
  text?: string;
  runs?: {
    text: string;
    endpoint?: { metadata?: { url?: string } };
  }[];
}

export interface PostImage {
  image?: { url: string }[];
}

export interface PostPollChoice {
  text?: PostText;
  vote_ratio_if_not_selected?: number;
  vote_percentage_if_not_selected?: PostText;
}

export interface PostAttachment extends PostImage {
  type: string;
  images?: PostImage[];
  video_id?: string;
  title?: PostText;
  thumbnails?: { url: string }[];
  thumbnail_overlays?: VideoOverlay[];
  choices?: PostPollChoice[];
  total_votes?: PostText;
}

export interface Post {
  id: string;
  channel_id: string;
  created_at?: number;
  published_at?: number;
  type?: string;
  content?: PostText;
  attachment?: PostAttachment;
  channel?: { name?: string; thumbnail_url?: string };
}

export async function fetchNotifications(params: {
  limit: number;
  offset: number;
  channelId?: string | null;
  postId?: string;
  isPost?: boolean;
}): Promise<NotificationsResponse> {
  const searchParams = new URLSearchParams({
    limit: String(params.limit),
    offset: String(params.offset),
  });
  if (params.channelId) {
    searchParams.set('channel_id', params.channelId);
  }
  if (params.postId) {
    searchParams.set('post_id', params.postId);
  }
  if (params.isPost !== undefined) {
    searchParams.set('is_post', params.isPost ? '1' : '0');
  }
  try {
    const res = await fetch(`/api/notifications?${searchParams.toString()}`);
    return res.json();
  } catch (err) {
    notifyApiError('GET', '/api/notifications', String(err));
    throw err;
  }
}

/**
 * Gets a saved notification.
 *
 * @param id - notification ID
 * @returns the notification, or null when the server does not have it
 */
export async function fetchNotification(id: string): Promise<NotificationItem | null> {
  const path = `/api/notifications/${encodeURIComponent(id)}`;
  try {
    const res = await fetch(path);
    if (res.status === 404) {
      return null;
    }
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    return await res.json();
  } catch (err) {
    notifyApiError('GET', path, String(err));
    throw err;
  }
}

export async function fetchAccounts(): Promise<AccountsResponse> {
  try {
    const res = await fetch('/api/accounts');
    return res.json();
  } catch (err) {
    notifyApiError('GET', '/api/accounts', String(err));
    throw err;
  }
}

/**
 * Gets a saved community post.
 * @returns the post, or null when the server does not have it
 */
export async function fetchPost(id: string): Promise<Post | null> {
  const path = `/api/posts/${encodeURIComponent(id)}`;
  try {
    const res = await fetch(path);
    if (res.status === 404) {
      return null;
    }
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    return await res.json();
  } catch (err) {
    notifyApiError('GET', path, String(err));
    throw err;
  }
}

export interface SessionStatus {
  expired: boolean;
}

export async function fetchSessionStatus(): Promise<SessionStatus> {
  try {
    const res = await fetch('/api/healthcheck/session');
    return res.json();
  } catch (err) {
    console.error('fetchSessionStatus failed:', err);
    return { expired: false };
  }
}
