import { notifyApiError } from './error';
import type { AccountsResponse } from './interfaces/account.interface';
import type { NotificationChannelsResponse, NotificationFilter, NotificationItem, NotificationsResponse } from './interfaces/notification.interface';
import type { Post } from './interfaces/post.interface';
import type { SessionStatus } from './interfaces/session.interface';

export async function fetchNotifications(params: Partial<NotificationFilter> & {
  limit: number;
  offset: number;
  postId?: string;
}): Promise<NotificationsResponse> {
  const searchParams = new URLSearchParams({
    limit: String(params.limit),
    offset: String(params.offset),
  });
  if (params.ownerId) {
    searchParams.set('owner_id', params.ownerId);
  }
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
 * Gets the channels that have notifications.
 *
 * @returns the channels, highest number of notifications first
 */
export async function fetchNotificationChannels(): Promise<NotificationChannelsResponse> {
  const path = '/api/notifications/channels';
  try {
    const res = await fetch(path);
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    return await res.json();
  } catch (err) {
    notifyApiError('GET', path, String(err));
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

export async function fetchSessionStatus(): Promise<SessionStatus> {
  try {
    const res = await fetch('/api/healthcheck/session');
    return res.json();
  } catch (err) {
    console.error('fetchSessionStatus failed:', err);
    return { expired: false };
  }
}
