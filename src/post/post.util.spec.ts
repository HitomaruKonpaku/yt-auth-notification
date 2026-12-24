import {
  cleanAttachment,
  cleanContent,
  cleanEndpointUrl,
  cleanRedirectLinks,
  cleanThumbnailUrl,
  getRealUrl,
  hashContent,
  removeMenu,
  removeUnusedFields,
} from './post.util';

const makeRedirect = (token: string, target: string) =>
  `https://www.youtube.com/redirect?event=backstage_event&redir_token=${token}&q=${encodeURIComponent(target)}`;

describe('getRealUrl', () => {
  it('should get the real link from a redirect link', () => {
    const target = 'https://example.com/a?b=1&c=%E3%81%82#d';

    expect(getRealUrl(makeRedirect('aaa', target))).toBe(target);
  });

  it('should not change other links', () => {
    expect(getRealUrl('/watch?v=v1')).toBe('/watch?v=v1');
    expect(getRealUrl('https://example.com/redirect?q=https://a.b')).toBe('https://example.com/redirect?q=https://a.b');
  });

  it('should keep the redirect link when it has no valid web link', () => {
    const noTarget = 'https://www.youtube.com/redirect?event=backstage_event';
    const script = makeRedirect('aaa', 'javascript:alert(1)');

    expect(getRealUrl(noTarget)).toBe(noTarget);
    expect(getRealUrl(script)).toBe(script);
  });
});

describe('cleanRedirectLinks', () => {
  it('should clean each url field at every level and keep the text', () => {
    const redirect = makeRedirect('aaa', 'https://example.com/');

    expect(cleanRedirectLinks({
      text: redirect,
      runs: [
        { endpoint: { payload: { url: redirect, nofollow: true }, metadata: { url: redirect } } },
      ],
    })).toEqual({
      text: redirect,
      runs: [
        { endpoint: { payload: { url: 'https://example.com/', nofollow: true }, metadata: { url: 'https://example.com/' } } },
      ],
    });
  });

  it('should accept an empty value', () => {
    expect(cleanRedirectLinks(undefined)).toBeUndefined();
    expect(cleanRedirectLinks(null)).toBeNull();
  });
});

describe('hashContent', () => {
  it('should give a different hash when the text or a link changes', () => {
    const makeContent = (text: string, url: string) => ({ text, runs: [{ text, endpoint: { metadata: { url } } }] });
    const hash = hashContent(makeContent('a', 'https://a.b/'));

    expect(hashContent(makeContent('a', 'https://a.b/'))).toBe(hash);
    expect(hashContent(makeContent('b', 'https://a.b/'))).not.toBe(hash);
    expect(hashContent(makeContent('a', 'https://a.c/'))).not.toBe(hash);
  });

  it('should ignore the size options of images but detect other images', () => {
    const makeImage = (id: string, options: string, height = 640) => ({
      type: 'BackstageImage',
      image: [
        { url: `https://yt3.ggpht.com/${id}=${options}`, width: 640, height },
      ],
    });
    const makeImages = (...images: Record<string, any>[]) => ({ type: 'PostMultiImage', images });
    const small = makeImage('a', 's640-rw-nd-v1', 360);
    const cropped = makeImage('a', 's640-c-fcrop64=1,00000000ffffffff-nd-v1');
    const other = makeImage('b', 's640-rw-nd-v1');

    expect(hashContent(small)).toBe(hashContent(cropped));
    expect(hashContent(small)).not.toBe(hashContent(other));
    expect(hashContent(makeImages(small, other))).toBe(hashContent(makeImages(cropped, other)));
    expect(hashContent(makeImages(small, other))).not.toBe(hashContent(makeImages(other, small)));
    expect(hashContent(makeImages(small, other))).not.toBe(hashContent(makeImages(small)));
  });
});

describe('removeMenu', () => {
  it('should remove the menu of a video and keep the other fields', () => {
    const video = { type: 'Video', video_id: 'v1', menu: { items: [] } };

    expect(removeMenu(video)).toEqual({ type: 'Video', video_id: 'v1' });
    expect(video.menu).toBeDefined();
  });

  it('should not change other attachments', () => {
    const image = { type: 'BackstageImage', image: [] };

    expect(removeMenu(image)).toBe(image);
  });

  it('should accept an empty attachment', () => {
    expect(removeMenu(undefined)).toBeUndefined();
    expect(removeMenu(null)).toBeNull();
  });
});

describe('cleanThumbnailUrl', () => {
  it('should remove all query values', () => {
    expect(cleanThumbnailUrl('https://i.ytimg.com/vi/v1/hq720.jpg?sqp=-oaymw==&rs=AOn4CL'))
      .toBe('https://i.ytimg.com/vi/v1/hq720.jpg');
    expect(cleanThumbnailUrl('https://i.ytimg.com/vi/v1/hq720.jpg?v=6a5e8ad9&sqp=CPya-oaymw==&rs=AOn4CL'))
      .toBe('https://i.ytimg.com/vi/v1/hq720.jpg');
    expect(cleanThumbnailUrl('https://i.ytimg.com/vi/v1/hq720.jpg?v=6a5e8ad9'))
      .toBe('https://i.ytimg.com/vi/v1/hq720.jpg');
  });

  it('should not change a link with no query', () => {
    const url = 'https://yt3.ggpht.com/abc=s640-c-fcrop64=1,00000000ffffffff-rw-nd-v1';

    expect(cleanThumbnailUrl(url)).toBe(url);
  });

  it('should accept an empty link', () => {
    expect(cleanThumbnailUrl(undefined)).toBeUndefined();
  });
});

describe('cleanAttachment', () => {
  it('should clean the menu and the thumbnail links of a video', () => {
    const video = {
      type: 'Video',
      video_id: 'v1',
      thumbnails: [
        { url: 'https://i.ytimg.com/vi/v1/hq720.jpg?sqp=abc&rs=def', width: 720 },
      ],
      menu: { items: [] },
    };

    expect(cleanAttachment(video)).toEqual({
      type: 'Video',
      video_id: 'v1',
      thumbnails: [
        { url: 'https://i.ytimg.com/vi/v1/hq720.jpg', width: 720 },
      ],
    });
  });

  it('should remove pp from the video link', () => {
    const makeVideo = (url: string) => ({ type: 'Video', endpoint: { name: 'watchEndpoint', metadata: { url, api_url: '/player' } } });

    expect(cleanAttachment(makeVideo('/watch?v=v1&pp=0gcJ'))).toEqual(makeVideo('/watch?v=v1'));
  });

  it('should remove the tracking codes of a poll', () => {
    const makePoll = (action: Record<string, any>) => ({
      type: 'Poll',
      choices: [
        { text: { text: 'Yes' }, action },
      ],
    });

    expect(cleanAttachment(makePoll({ clickTrackingParams: 'abc', id: 1 }))).toEqual(makePoll({ id: 1 }));
  });

  it('should remove the link to the own post from images', () => {
    const image = { type: 'BackstageImage', image: [{ url: 'https://yt3.ggpht.com/a=s640-nd-v1', width: 640 }] };
    const ytImage = { ...image, endpoint: { metadata: { url: '/post/p1' } } };

    expect(cleanAttachment(ytImage)).toEqual(image);
    expect(cleanAttachment({ type: 'PostMultiImage', images: [ytImage, ytImage] }))
      .toEqual({ type: 'PostMultiImage', images: [image, image] });
  });

  it('should keep only the time status overlay of a video', () => {
    const status = { type: 'ThumbnailOverlayTimeStatus', style: 'LIVE', text: 'LIVE' };

    expect(cleanAttachment({
      type: 'Video',
      thumbnail_overlays: [
        status,
        { type: 'ThumbnailOverlayToggleButton' },
        { type: 'ThumbnailOverlayNowPlaying' },
      ],
    })).toEqual({ type: 'Video', thumbnail_overlays: [status] });
  });

  it('should accept a video with no thumbnails', () => {
    expect(cleanAttachment({ type: 'Video', video_id: 'v1' })).toEqual({ type: 'Video', video_id: 'v1' });
  });

  it('should not change other or empty attachments', () => {
    const image = { type: 'BackstageImage', image: [] };

    expect(cleanAttachment(image)).toEqual(image);
    expect(cleanAttachment(undefined)).toBeUndefined();
    expect(cleanAttachment(null)).toBeNull();
  });
});

describe('cleanEndpointUrl', () => {
  it('should remove pp and keep the other query values', () => {
    expect(cleanEndpointUrl('/watch?v=v1&pp=0gcJ')).toBe('/watch?v=v1');
    expect(cleanEndpointUrl('/watch?v=v1&pp=0gcJ&t=10s')).toBe('/watch?v=v1&t=10s');
    expect(cleanEndpointUrl('/watch?pp=0gcJ&v=v1')).toBe('/watch?v=v1');
  });

  it('should not change a link with no pp', () => {
    expect(cleanEndpointUrl('/watch?v=v1&app=desktop')).toBe('/watch?v=v1&app=desktop');
    expect(cleanEndpointUrl('/@channel')).toBe('/@channel');
  });
});

describe('cleanContent', () => {
  it('should remove pp from the links in the text', () => {
    const makeContent = (url: string) => ({
      text: 'Watch this',
      runs: [
        { text: 'Watch ' },
        { text: 'this', endpoint: { metadata: { url } } },
      ],
      rtl: false,
    });

    expect(cleanContent(makeContent('/watch?v=v1&pp=0gcJ'))).toEqual(makeContent('/watch?v=v1'));
  });

  it('should remove the tracking codes', () => {
    expect(cleanContent({ runs: [{ text: 'a', endpoint: { clickTrackingParams: 'abc' } }] }))
      .toEqual({ runs: [{ text: 'a', endpoint: {} }] });
  });

  it('should save the real link of an external link', () => {
    const makeContent = (url: string) => ({ runs: [{ text: 'a', endpoint: { metadata: { url } } }] });

    expect(cleanContent(makeContent(makeRedirect('aaa', 'https://example.com/')))).toEqual(makeContent('https://example.com/'));
  });

  it('should accept text with no links and empty content', () => {
    expect(cleanContent({ text: 'Hello' })).toEqual({ text: 'Hello' });
    expect(cleanContent(undefined)).toBeUndefined();
    expect(cleanContent(null)).toBeNull();
  });
});

describe('removeUnusedFields', () => {
  it.each([
    'clickTrackingParams',
    'trackingParams',
    'playerParams',
    'watchEndpointSupportedOnesieConfig',
    'toggled_endpoint',
    'untoggled_endpoint',
    'select_endpoint',
    'deselect_endpoint',
  ])('should remove %s at every level and keep the rest', (field) => {
    const value = {
      [field]: 'a',
      name: 'x',
      empty: null,
      items: [
        { [field]: { url: 'b' }, id: 1 },
        { payload: { [field]: 'c', videoId: 'v1', params: 'p' } },
      ],
    };

    const result = removeUnusedFields(value);

    expect(JSON.stringify(result)).toBe('{"name":"x","empty":null,"items":[{"id":1},{"payload":{"videoId":"v1","params":"p"}}]}');
    expect(value[field]).toBe('a');
  });

  it('should accept an empty value', () => {
    expect(removeUnusedFields(undefined)).toBeUndefined();
    expect(removeUnusedFields(null)).toBeNull();
  });
});
