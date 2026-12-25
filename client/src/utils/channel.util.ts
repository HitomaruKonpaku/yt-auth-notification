import type { NotificationChannel } from '../interfaces/notification.interface';

/** Distance between a katakana character and the same hiragana character. */
const KATAKANA_OFFSET = 0x60;

/** The most channels that a search gives. */
const SEARCH_LIMIT = 10;

/** The most channels in the list of recent choices. */
const RECENT_LIMIT = 5;

/**
 * Makes texts equal that differ only in upper/lower case, full/half width, or hiragana/katakana.
 *
 * @param text - the text
 * @returns the text to compare
 */
const normalizeText = (text: string): string => text
  .normalize('NFKC')
  .toLowerCase()
  .replace(/[\u30a1-\u30f6]/g, (character) => String.fromCharCode(character.charCodeAt(0) - KATAKANA_OFFSET));

/**
 * Checks if a word of the text starts with the search word.
 *
 * @param text - normalized text
 * @param word - normalized search word
 * @returns true if one match is at the start of a word
 */
const hasWordStart = (text: string, word: string): boolean => {
  for (let index = text.indexOf(word); index !== -1; index = text.indexOf(word, index + 1)) {
    if (index === 0 || !/[\p{L}\p{N}]/u.test(text[index - 1])) {
      return true;
    }
  }
  return false;
};

/**
 * Gets the text that shows a channel.
 *
 * @param channel - the channel
 * @returns the name, or else the handle, or else the ID
 */
export const getChannelLabel = (channel: NotificationChannel): string => channel.name ?? channel.handle ?? channel.id;

/**
 * Searches channels by name and handle, or by the full ID. All words must match, in any order.
 * Matches at the start of a word come first, then the channels with more notifications.
 *
 * @param channels - all channels
 * @param search - search text, empty for all
 * @param limit - the most channels to return
 * @returns the best matches
 */
export const searchChannels = (channels: NotificationChannel[], search: string, limit = SEARCH_LIMIT): NotificationChannel[] => {
  const words = normalizeText(search).split(/\s+/).filter(Boolean);

  return channels
    .map((channel) => ({
      channel,
      text: normalizeText([channel.name, channel.handle].filter(Boolean).join(' ') || channel.id),
    }))
    .filter(({ channel, text }) => channel.id === search.trim() || words.every((word) => text.includes(word)))
    .map(({ channel, text }) => ({ channel, isWordStart: words.every((word) => hasWordStart(text, word)) }))
    .sort((a, b) => Number(b.isWordStart) - Number(a.isWordStart) || b.channel.count - a.channel.count)
    .slice(0, limit)
    .map(({ channel }) => channel);
};

/**
 * Puts a channel at the top of the recent choices.
 *
 * @param recentIds - channel IDs, the newest choice first
 * @param channelId - the new choice
 * @returns the new list
 */
export const addRecentChannelId = (recentIds: string[], channelId: string): string[] => [
  channelId,
  ...recentIds.filter((id) => id !== channelId),
].slice(0, RECENT_LIMIT);

/**
 * Checks the saved recent choices.
 *
 * @param value - the saved value
 * @returns channel IDs, empty if the value is not a list
 */
export const getValidChannelIds = (value: unknown): string[] => (
  Array.isArray(value) ? value.filter((id) => typeof id === 'string') : []
);

/**
 * Splits the channels into the recent choices and the others with the most notifications.
 *
 * @param channels - all channels
 * @param recentIds - channel IDs, the newest choice first
 * @param limit - the most channels to return, both lists together
 * @returns the two lists, a channel is in one of them only
 */
export const splitRecentChannels = (channels: NotificationChannel[], recentIds: string[], limit = SEARCH_LIMIT) => {
  const recent = recentIds
    .map((id) => channels.find((channel) => channel.id === id))
    .filter((channel) => channel !== undefined);
  const others = channels.filter((channel) => !recentIds.includes(channel.id));

  return { recent, others: searchChannels(others, '', limit - recent.length) };
};
