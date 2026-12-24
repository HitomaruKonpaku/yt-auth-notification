import { createHash } from 'crypto';
import { YTNodes } from 'youtubei.js';

export function isBackstagePost(node: { type: string }): node is YTNodes.BackstagePost {
  return node.type === 'BackstagePost';
}

/**
 * Get the part of a post value that shows an edit. A video attachment also has
 * tracking codes, thumbnail links and relative times, which change on each request.
 * @param value - The post content or attachment
 * @returns The part to compare
 */
const getComparedValue = (value: Record<string, any>): Record<string, any> => {
  if (value.type !== 'Video') {
    return value;
  }

  return {
    type: value.type,
    video_id: value.video_id,
    title: value.title?.text,
  };
};

/**
 * Hash post content to detect edits. YouTube puts a new `redir_token` in
 * external links on each request, so the token is not part of the hash.
 * @param value - The post content or attachment
 * @returns The SHA-256 hash in hex
 */
export const hashContent = (value: Record<string, any>): string => {
  const json = JSON.stringify(getComparedValue(value)).replace(/redir_token=[^&"\\]*/g, 'redir_token=');
  return createHash('sha256').update(json).digest('hex');
};
