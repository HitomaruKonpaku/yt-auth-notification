const YOUTUBE_URL = 'https://www.youtube.com';

/**
 * Gets the path of our post page.
 *
 * @param id - post ID
 * @returns the path
 */
export const getPostPageUrl = (id: string): string => `/post/${id}`;

/**
 * Gets the path of our notification page.
 *
 * @param id - notification ID
 * @returns the path
 */
export const getNotificationPageUrl = (id: string): string => `/notification/${id}`;

/**
 * Gets the YouTube link of a channel.
 *
 * @param id - channel ID
 * @returns the URL
 */
export const getYoutubeChannelUrl = (id: string): string => `${YOUTUBE_URL}/channel/${id}`;

/**
 * Gets the YouTube link of a video.
 *
 * @param id - video ID
 * @returns the URL
 */
export const getYoutubeVideoUrl = (id: string): string => `${YOUTUBE_URL}/watch?v=${id}`;

/**
 * Gets the YouTube link of a comment. The video page shows this comment first.
 *
 * @param videoId - video ID
 * @param commentId - comment ID
 * @returns the URL
 */
export const getYoutubeCommentUrl = (videoId: string, commentId: string): string => `${getYoutubeVideoUrl(videoId)}&lc=${commentId}`;

/**
 * Gets the YouTube link of a community post.
 *
 * @param id - post ID
 * @returns the URL
 */
export const getYoutubePostUrl = (id: string): string => `${YOUTUBE_URL}/post/${id}`;

/**
 * Gets the small thumbnail image of a video.
 *
 * @param id - video ID
 * @returns the image URL
 */
export const getYoutubeThumbnailUrl = (id: string): string => `https://i.ytimg.com/vi/${id}/default.jpg`;

/**
 * Resolves a saved link. YouTube saves its own links as relative paths.
 *
 * @param url - the saved link
 * @returns the absolute URL, or undefined when it is not a web link
 */
export const resolveYoutubeUrl = (url?: string): string | undefined => {
  if (!url || !URL.canParse(url, YOUTUBE_URL)) {
    return undefined;
  }
  const resolved = new URL(url, YOUTUBE_URL);
  return ['http:', 'https:'].includes(resolved.protocol) ? resolved.toString() : undefined;
};
