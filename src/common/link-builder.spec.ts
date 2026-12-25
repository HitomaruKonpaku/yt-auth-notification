import { buildYtEndpointUrl, buildYtHandleUrl, buildYtVideoThumbnailUrl } from './link-builder';

describe('link-builder', () => {
  it('builds the channel link from a handle', () => {
    expect(buildYtHandleUrl('@tsuna_nekota')).toBe('https://www.youtube.com/@tsuna_nekota');
  });

  it('builds the video thumbnail link', () => {
    expect(buildYtVideoThumbnailUrl('vid')).toBe('https://i.ytimg.com/vi/vid/default.jpg');
  });

  it.each([
    [{ video_id: 'vid', linked_comment_id: 'lc', endpoint_url: '/x' }, 'https://youtube.com/watch?v=vid&lc=lc'],
    [{ endpoint_url: '/watch?v=vid&pp=abc' }, 'https://youtube.com/watch?v=vid'],
    [{ linked_comment_id: 'lc' }, null],
  ])('builds the notification link of %j', (opts, expected) => {
    expect(buildYtEndpointUrl(opts)).toBe(expected);
  });
});
