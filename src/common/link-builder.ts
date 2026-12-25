export interface YoutubeLinkParams {
  video_id?: string;
  linked_comment_id?: string;
  endpoint_url?: string;
}

/**
 * Builds the channel link from a handle.
 *
 * @param handle - channel handle, with `@`
 * @returns the URL
 */
export function buildYtHandleUrl(handle: string): string {
  return `https://www.youtube.com/${handle}`;
}

/**
 * Reads the channel ID of a channel link, for example of a gift membership.
 *
 * @param url - saved endpoint link, for example `/channel/UC.../membership`
 * @returns the channel ID, or undefined when the link is not a channel link
 */
export function getEndpointChannelId(url?: string): string | undefined {
  return url?.match(/^\/channel\/(UC[\w-]+)/)?.[1];
}

export function buildYtVideoThumbnailUrl(videoId: string): string {
  return `https://i.ytimg.com/vi/${videoId}/default.jpg`;
}

export function buildYtEndpointUrl(opts: YoutubeLinkParams): string | null {
  if (opts.linked_comment_id && opts.video_id) {
    return `https://youtube.com/watch?v=${opts.video_id}&lc=${opts.linked_comment_id}`;
  }
  if (opts.endpoint_url) {
    const url = new URL(opts.endpoint_url, 'https://youtube.com');
    url.searchParams.delete('pp');
    return url.toString();
  }
  return null;
}
