import type { VideoOverlay } from '../interfaces/video.interface';

/**
 * Gets the label for the corner of a video thumbnail.
 *
 * @param overlays - the saved thumbnail overlays
 * @returns the video length, for example `4:28:23`, or the live status. Undefined if none is saved.
 */
export const getVideoLabel = (overlays?: VideoOverlay[]): string | undefined => (
  overlays?.find((overlay) => overlay.type === 'ThumbnailOverlayTimeStatus')?.text
);
