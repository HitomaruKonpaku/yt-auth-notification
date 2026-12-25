import {
  getNotificationPageUrl,
  getPostPageUrl,
  getYoutubeChannelUrl,
  getYoutubeCommentUrl,
  getYoutubePostUrl,
  getYoutubeThumbnailUrl,
  getYoutubeVideoUrl,
  resolveYoutubeUrl,
} from './link.util';

describe('link.util', () => {
  it('builds the links of our pages', () => {
    expect(getPostPageUrl('Ugk1')).toBe('/post/Ugk1');
    expect(getNotificationPageUrl('123')).toBe('/notification/123');
  });

  it('builds the YouTube links', () => {
    expect(getYoutubeChannelUrl('UC1')).toBe('https://www.youtube.com/channel/UC1');
    expect(getYoutubeVideoUrl('vid')).toBe('https://www.youtube.com/watch?v=vid');
    expect(getYoutubeCommentUrl('vid', 'lc.1')).toBe('https://www.youtube.com/watch?v=vid&lc=lc.1');
    expect(getYoutubePostUrl('Ugk1')).toBe('https://www.youtube.com/post/Ugk1');
    expect(getYoutubeThumbnailUrl('vid')).toBe('https://i.ytimg.com/vi/vid/default.jpg');
  });

  it.each([
    ['/watch?v=vid', 'https://www.youtube.com/watch?v=vid'],
    ['https://example.com/a', 'https://example.com/a'],
    ['javascript:alert(1)', undefined],
    ['http://', undefined],
    ['', undefined],
    [undefined, undefined],
  ])('resolves the saved link %s', (url, expected) => {
    expect(resolveYoutubeUrl(url)).toBe(expected);
  });
});
