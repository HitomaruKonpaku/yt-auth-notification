import type { NotificationChannel } from '../interfaces/notification.interface';
import { addRecentChannelId, getChannelLabel, getValidChannelIds, searchChannels, splitRecentChannels } from './channel.util';

const createChannel = (id: string, name: string | null, handle: string | null, count: number): NotificationChannel => ({
  id,
  name,
  handle,
  thumbnail_url: null,
  count,
});

const CHANNELS = [
  createChannel('UCtsuna', '猫汰つな / Nekota Tsuna', '@tsuna_nekota', 5),
  createChannel('UCremia', 'Remia Aotsuki 【VSPO! EN】', '@RemiaAotsuki', 30),
  createChannel('UCnekota', 'Nekota Clips [VSPO]', '@nekotaclips', 2),
  createChannel('UCinside', 'Watsuna Fan', null, 99),
  createChannel('UCnoname', null, null, 1),
];

const search = (text: string) => searchChannels(CHANNELS, text).map((channel) => channel.id);

describe('searchChannels', () => {
  it.each([
    'tsuna',
    'TSUNA',
    'ＴＳＵＮＡ',
    '  tsuna ',
  ])('finds "%s", with a match at the start of a word first', (text) => {
    expect(search(text)).toEqual(['UCtsuna', 'UCinside']);
  });

  it.each([
    'つな',
    'ツナ',
    'ﾂﾅ',
  ])('finds "%s" in hiragana and katakana', (text) => {
    expect(search(text)).toEqual(['UCtsuna']);
  });

  it('searches the handle', () => {
    expect(search('@tsuna')).toEqual(['UCtsuna']);
    expect(search('tsuna_nekota')).toEqual(['UCtsuna']);
  });

  it('needs all words, in any order', () => {
    expect(search('nekota vspo')).toEqual(['UCnekota']);
    expect(search('vspo nekota')).toEqual(['UCnekota']);
    expect(search('vspo unknown')).toEqual([]);
  });

  it('puts the higher count first', () => {
    expect(search('vspo')).toEqual(['UCremia', 'UCnekota']);
  });

  it.each(['', '   '])('gives the channels with the most notifications for "%s"', (text) => {
    expect(search(text)).toEqual(['UCinside', 'UCremia', 'UCtsuna', 'UCnekota', 'UCnoname']);
  });

  it('gives 10 channels at most', () => {
    const channels = Array.from({ length: 15 }, (_, index) => createChannel(`UC${index}`, `Name ${index}`, null, index));
    expect(searchChannels(channels, '')).toHaveLength(10);
    expect(searchChannels(channels, 'name', 3).map((channel) => channel.id)).toEqual(['UC14', 'UC13', 'UC12']);
  });

  it.each(['(', '*', '[', '\\'])('does not fail for "%s"', (text) => {
    expect(() => search(text)).not.toThrow();
  });

  it('finds a channel without a name by its ID', () => {
    expect(search('ucnoname')).toEqual(['UCnoname']);
  });

  it('finds a channel by its full ID', () => {
    expect(search(' UCtsuna ')).toEqual(['UCtsuna']);
  });

  it('does not change the list', () => {
    const channels = [...CHANNELS];
    searchChannels(channels, '');
    expect(channels).toEqual(CHANNELS);
  });
});

describe('getChannelLabel', () => {
  it('gives the name, or else the handle, or else the ID', () => {
    expect(getChannelLabel(createChannel('UC1', 'Name', '@handle', 1))).toBe('Name');
    expect(getChannelLabel(createChannel('UC1', null, '@handle', 1))).toBe('@handle');
    expect(getChannelLabel(createChannel('UC1', null, null, 1))).toBe('UC1');
  });
});

describe('addRecentChannelId', () => {
  it('puts the new choice first', () => {
    expect(addRecentChannelId(['UC1'], 'UC2')).toEqual(['UC2', 'UC1']);
  });

  it('moves a channel that is already in the list to the top', () => {
    expect(addRecentChannelId(['UC1', 'UC2', 'UC3'], 'UC3')).toEqual(['UC3', 'UC1', 'UC2']);
  });

  it('keeps 5 channels', () => {
    expect(addRecentChannelId(['UC1', 'UC2', 'UC3', 'UC4', 'UC5'], 'UC6')).toEqual(['UC6', 'UC1', 'UC2', 'UC3', 'UC4']);
  });
});

describe('getValidChannelIds', () => {
  it('keeps a valid list', () => {
    expect(getValidChannelIds(['UC2', 'UC1'])).toEqual(['UC2', 'UC1']);
  });

  it.each([undefined, null, {}, 'UC1', 1])('gives an empty list for %p', (value) => {
    expect(getValidChannelIds(value)).toEqual([]);
  });

  it('ignores items that are not text', () => {
    expect(getValidChannelIds([1, 'UC1', null])).toEqual(['UC1']);
  });
});

describe('splitRecentChannels', () => {
  const split = (recentIds: string[], limit?: number) => {
    const { recent, others } = splitRecentChannels(CHANNELS, recentIds, limit);
    return [recent.map((channel) => channel.id), others.map((channel) => channel.id)];
  };

  it('gives the recent channels in their order, then the others by count, each channel one time', () => {
    expect(split(['UCnekota', 'UCremia'])).toEqual([['UCnekota', 'UCremia'], ['UCinside', 'UCtsuna', 'UCnoname']]);
  });

  it('ignores a recent channel that is not in the list', () => {
    expect(split(['UCgone', 'UCtsuna'])).toEqual([['UCtsuna'], ['UCinside', 'UCremia', 'UCnekota', 'UCnoname']]);
  });

  it('counts the recent channels in the limit', () => {
    expect(split(['UCnekota'], 3)).toEqual([['UCnekota'], ['UCinside', 'UCremia']]);
  });
});
