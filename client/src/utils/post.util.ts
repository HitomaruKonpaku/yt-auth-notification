import { diffWordsWithSpace } from 'diff';
import type { PostAttachment, PostEdit, PostHistory, PostText, PostTextPart } from '../interfaces/post.interface';
import { getImageId } from './image.util';

/**
 * Longest time between the text row and the attachment row of one fetch, in milliseconds
 * @type {number}
 */
const SAME_FETCH_MS = 10_000;

/**
 * Gets the image links of a post attachment.
 *
 * @param attachment - the attachment
 * @returns one link for each image, or an empty list for a different attachment
 */
export const getPostImageUrls = (attachment?: PostAttachment | null): string[] => {
  if (attachment?.type === 'BackstageImage') {
    return attachment.image?.[0]?.url
      ? [attachment.image[0].url]
      : [];
  }

  if (attachment?.type === 'PostMultiImage') {
    return (attachment.images ?? []).flatMap((image) => image.image?.[0]?.url ?? []);
  }

  return [];
};

/**
 * Finds the text that was added or removed.
 *
 * @param before - the old text
 * @param after - the new text
 * @returns the full text in parts, or undefined when the texts are equal
 */
const getTextParts = (before: string, after: string): PostTextPart[] | undefined => {
  if (before === after) {
    return undefined;
  }

  return diffWordsWithSpace(before, after).map(({ value, added, removed }) => ({ value, added, removed }));
};

/**
 * Finds the images that are not in the other list. The size options do not count.
 *
 * @param urls - the image links
 * @param others - the links to compare with
 * @returns the links that only the first list has
 */
const getMissingImages = (urls: string[], others: string[]): string[] => {
  const otherIds = new Set(others.map(getImageId));
  return urls.filter((url) => !otherIds.has(getImageId(url)));
};

/**
 * Compares two saved versions of the same part of a post.
 *
 * @param before - the old version
 * @param after - the new version
 * @returns the edit, or undefined when the text and the images are the same
 */
const getEdit = (before: PostHistory, after: PostHistory): PostEdit | undefined => {
  const seen_at = after.created_at ?? 0;

  if (after.key === 'content') {
    const text = getTextParts(
      (before.value as PostText | null)?.text ?? '',
      (after.value as PostText | null)?.text ?? '',
    );
    return text && { seen_at, text, addedImages: [], removedImages: [] };
  }

  const oldUrls = getPostImageUrls(before.value as PostAttachment | null);
  const newUrls = getPostImageUrls(after.value as PostAttachment | null);
  const addedImages = getMissingImages(newUrls, oldUrls);
  const removedImages = getMissingImages(oldUrls, newUrls);
  if (addedImages.length === 0 && removedImages.length === 0) {
    return undefined;
  }

  return { seen_at, text: undefined, addedImages, removedImages };
};

/**
 * Finds what the author changed between the saved versions of a post.
 *
 * @param history - the saved versions, oldest first
 * @returns the edits, newest first
 */
export const getPostEdits = (history: PostHistory[]): PostEdit[] => {
  const latest = new Map<string, PostHistory>();
  const edits: PostEdit[] = [];

  for (const row of history) {
    const before = latest.get(row.key);
    latest.set(row.key, row);

    const edit = before && getEdit(before, row);
    if (!edit) {
      continue;
    }

    const last = edits[edits.length - 1];
    if (!last || edit.seen_at - last.seen_at > SAME_FETCH_MS) {
      edits.push(edit);
      continue;
    }

    // The text and the images of one fetch are saved in two rows
    last.text = edit.text ?? last.text;
    last.addedImages.push(...edit.addedImages);
    last.removedImages.push(...edit.removedImages);
  }

  return edits.reverse();
};
