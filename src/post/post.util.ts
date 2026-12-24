import { createHash } from 'crypto';
import { YTNodes } from 'youtubei.js';

export function isBackstagePost(node: { type: string }): node is YTNodes.BackstagePost {
  return node.type === 'BackstagePost';
}

/**
 * YouTube tracking, player and button fields that the app does not use. Some of
 * them change between requests, so they look like edits.
 * @type {string[]}
 */
const UNUSED_FIELDS = [
  'clickTrackingParams',
  'trackingParams',
  'playerParams',
  'watchEndpointSupportedOnesieConfig',
  'toggled_endpoint',
  'untoggled_endpoint',
  'select_endpoint',
  'deselect_endpoint',
];

/**
 * Remove each field of `UNUSED_FIELDS`, at every level
 * @param value - The post content or attachment, or a part of it
 * @returns A copy without these fields
 */
export const removeUnusedFields = <T extends Record<string, any> | null | undefined>(value: T): T => {
  if (!value) {
    return value;
  }

  const json = JSON.stringify(value, (key, item) => {
    return UNUSED_FIELDS.includes(key)
      ? undefined
      : item;
  });
  return JSON.parse(json);
};

/**
 * Start of the YouTube links that redirect to an external site
 * @type {string}
 */
const REDIRECT_URL_PREFIX = 'https://www.youtube.com/redirect?';

/**
 * Get the real link from a YouTube redirect link. The redirect link has a new
 * token on each request.
 * @param url - The link
 * @returns The real link, or the same link when it is not a redirect to a web link
 */
export const getRealUrl = (url: string): string => {
  if (!url.startsWith(REDIRECT_URL_PREFIX)) {
    return url;
  }

  const target = new URL(url).searchParams.get('q');
  if (!target || !URL.canParse(target)) {
    return url;
  }

  const { protocol } = new URL(target);
  return ['http:', 'https:'].includes(protocol)
    ? target
    : url;
};

/**
 * Change each redirect link in a `url` field to the real link, at every level
 * @param value - The post content or attachment
 * @returns A copy with the real links
 */
export const cleanRedirectLinks = <T extends Record<string, any> | null | undefined>(value: T): T => {
  if (!value) {
    return value;
  }

  const json = JSON.stringify(value, (key, item) => {
    return key === 'url' && typeof item === 'string'
      ? getRealUrl(item)
      : item;
  });
  return JSON.parse(json);
};

/**
 * Check if a thumbnail overlay shows the length or the live status of a video
 * @param overlay - The thumbnail overlay
 * @returns `true` for the time status overlay
 */
const isTimeStatus = (overlay: Record<string, any>): boolean => {
  return overlay.type === 'ThumbnailOverlayTimeStatus';
};

/**
 * Remove the YouTube menu ("Save to playlist", "Share") from a video attachment.
 * The app does not use it, and it is the largest field.
 * @param attachment - The post attachment
 * @returns The attachment without the menu
 */
export const removeMenu = <T extends Record<string, any> | null | undefined>(attachment: T): T => {
  if (attachment?.type !== 'Video') {
    return attachment;
  }

  const { menu, ...rest } = attachment;
  return rest as T;
};

/**
 * Remove the parameters (`v`, `sqp`, `rs`) from a thumbnail link. They change
 * between requests, and YouTube also serves the image without them.
 * @param url - The thumbnail link
 * @returns The link without parameters
 */
export const cleanThumbnailUrl = (url?: string): string | undefined => {
  return url?.split('?')[0];
};

/**
 * Remove the player parameter (`pp`) from a YouTube link. It can change between
 * requests, and the link works without it.
 * @param url - The link, with or without the host
 * @returns The link without this parameter
 */
export const cleanEndpointUrl = (url: string): string => {
  const [path, query] = url.split('?');
  if (!query) {
    return url;
  }

  const cleanQuery = query
    .split('&')
    .filter((param) => !param.startsWith('pp='))
    .join('&');
  return cleanQuery
    ? `${path}?${cleanQuery}`
    : path;
};

/**
 * Clean the link of an item that has an endpoint
 * @param item - The video attachment or text run
 * @returns The item with a clean link
 */
const cleanEndpoint = (item: Record<string, any>): Record<string, any> => {
  const url = item.endpoint?.metadata?.url;
  if (!url) {
    return item;
  }

  const metadata = { ...item.endpoint.metadata, url: cleanEndpointUrl(url) };
  return { ...item, endpoint: { ...item.endpoint, metadata } };
};

/**
 * Clean the links and remove the unused fields in the text of a post
 * @param content - The post content
 * @returns The content to save
 */
export const cleanContent = <T extends Record<string, any> | null | undefined>(content: T): T => {
  const cleaned = cleanRedirectLinks(removeUnusedFields(content));
  if (!cleaned?.runs) {
    return cleaned;
  }

  return { ...cleaned, runs: cleaned.runs.map(cleanEndpoint) };
};

/**
 * Remove the link of an image. It only opens the post that has the image.
 * @param image - The image
 * @returns The image without the link
 */
const removeImageLink = (image: Record<string, any>): Record<string, any> => {
  const { endpoint, ...rest } = image;
  return rest;
};

/**
 * Clean the link, thumbnails and overlays of a video attachment
 * @param video - The video attachment
 * @returns The video to save
 */
const cleanVideo = (video: Record<string, any>): Record<string, any> => {
  const cleaned = cleanEndpoint(removeMenu(video));
  if (cleaned.thumbnails) {
    cleaned.thumbnails = cleaned.thumbnails.map((thumbnail: Record<string, any>) => ({
      ...thumbnail,
      url: cleanThumbnailUrl(thumbnail.url),
    }));
  }
  if (cleaned.thumbnail_overlays) {
    cleaned.thumbnail_overlays = cleaned.thumbnail_overlays.filter(isTimeStatus);
  }
  return cleaned;
};

/**
 * Remove the data that the app does not use from an attachment
 * @param attachment - The post attachment
 * @returns The attachment to save
 */
export const cleanAttachment = <T extends Record<string, any> | null | undefined>(attachment: T): T => {
  const usedAttachment = cleanRedirectLinks(removeUnusedFields(attachment));
  if (usedAttachment?.type === 'Video') {
    return cleanVideo(usedAttachment) as T;
  }

  if (usedAttachment?.type === 'BackstageImage') {
    return removeImageLink(usedAttachment) as T;
  }

  if (usedAttachment?.type === 'PostMultiImage' && usedAttachment.images) {
    return { ...usedAttachment, images: usedAttachment.images.map(removeImageLink) };
  }

  return usedAttachment;
};

/**
 * Get the image link without the size options, which change between requests
 * @param image - The image
 * @returns The link that identifies the picture
 */
const getImageId = (image: Record<string, any>): string | undefined => {
  return image.image?.[0]?.url?.split('=')[0];
};

/**
 * Get the part of a post value that shows an edit. A video attachment also has
 * thumbnail links and relative times, and images have size options. They change
 * between requests.
 * @param value - The post content or attachment
 * @returns The part to compare
 */
const getComparedValue = (value: Record<string, any>): Record<string, any> => {
  if (value.type === 'BackstageImage') {
    return { type: value.type, image: getImageId(value) };
  }

  if (value.type === 'PostMultiImage') {
    return { type: value.type, images: value.images?.map(getImageId) };
  }

  if (value.type !== 'Video') {
    return value;
  }

  const timeStatus = value.thumbnail_overlays?.find(isTimeStatus);
  return {
    type: value.type,
    video_id: value.video_id,
    title: value.title?.text,
    // UPCOMING, LIVE, or DEFAULT for an ended stream or a normal video
    status: timeStatus?.style,
  };
};

/**
 * Hash post content to detect edits
 * @param value - The post content or attachment
 * @returns The SHA-256 hash in hex
 */
export const hashContent = (value: Record<string, any>): string => {
  const json = JSON.stringify(getComparedValue(value));
  return createHash('sha256').update(json).digest('hex');
};
