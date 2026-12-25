/**
 * Changes the size options at the end of a Google image URL. The saved URLs crop most images to a square.
 *
 * @param url - the saved URL, for example `https://yt3.ggpht.com/abc=s640-c-fcrop64=1,...`
 * @param options - the new options, for example `s0`
 * @returns the new URL, or the same URL if it has no size options
 */
const setImageOptions = (url: string, options: string): string => url.replace(/=[swh]\d+(-.*)?$/, `=${options}`);

/**
 * Gets the full image for display: not cropped, 1600 px at most, animations included.
 *
 * @param url - the saved URL
 * @returns the display URL
 */
export const getDisplayImageUrl = (url: string): string => setImageOptions(url, 's1600-rwa');

/**
 * Gets the original image: not cropped, full size.
 *
 * @param url - the saved URL
 * @returns the original URL
 */
export const getOriginalImageUrl = (url: string): string => setImageOptions(url, 's0');

/**
 * Gets the part of an image URL that identifies the picture. The size options can change between requests.
 *
 * @param url - the saved URL
 * @returns the URL without the size options
 */
export const getImageId = (url: string): string => url.split('=')[0];
