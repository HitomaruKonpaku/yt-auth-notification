import type { PostAttachment, PostHistory } from '../interfaces/post.interface';
import { getPostEdits, getPostImageUrls } from './post.util';

const text = (created_at: number, value: string): PostHistory => ({
  key: 'content',
  created_at,
  value: { text: value },
});

const makeImages = (...urls: string[]): PostAttachment => ({
  type: 'PostMultiImage',
  images: urls.map((url) => ({ image: [{ url }] })),
});

const images = (created_at: number, ...urls: string[]): PostHistory => ({
  key: 'attachment',
  created_at,
  value: makeImages(...urls),
});

const video = (created_at: number, style: string): PostHistory => ({
  key: 'attachment',
  created_at,
  value: {
    type: 'Video',
    video_id: 'v1',
    thumbnail_overlays: [{ type: 'ThumbnailOverlayTimeStatus', style }],
  } as unknown as PostAttachment,
});

describe('getPostImageUrls', () => {
  it('returns the link of one image', () => {
    expect(getPostImageUrls({ type: 'BackstageImage', image: [{ url: 'x=s640' }, { url: 'x=s320' }] })).toEqual(['x=s640']);
  });

  it('returns the links of many images', () => {
    expect(getPostImageUrls(makeImages('x=s640', 'y=s640'))).toEqual(['x=s640', 'y=s640']);
  });

  it('returns nothing for a video or an empty value', () => {
    expect(getPostImageUrls({ type: 'Video', video_id: 'v1' })).toEqual([]);
    expect(getPostImageUrls(null)).toEqual([]);
    expect(getPostImageUrls()).toEqual([]);
  });
});

describe('getPostEdits', () => {
  it('returns no edits for one version', () => {
    expect(getPostEdits([text(1, 'a'), images(2, 'x=s640')])).toEqual([]);
  });

  it('shows the added and removed text', () => {
    const edits = getPostEdits([text(1, 'at 17:00 ish'), text(20000, 'at 17:00 JST ish')]);
    expect(edits).toHaveLength(1);
    expect(edits[0].seen_at).toBe(20000);
    const added = edits[0].text!.filter((part) => part.added).map((part) => part.value).join('');
    expect(added.trim()).toBe('JST');
    expect(edits[0].text!.some((part) => part.removed)).toBe(false);
  });

  it('shows the added and removed images', () => {
    const edits = getPostEdits([images(1, 'x=s640', 'y=s640'), images(20000, 'y=s640', 'z=s640')]);
    expect(edits).toEqual([
      { seen_at: 20000, text: undefined, addedImages: ['z=s640'], removedImages: ['x=s640'] },
    ]);
  });

  it('shows all images as removed for an empty value', () => {
    const edits = getPostEdits([images(1, 'x=s640'), { key: 'attachment', created_at: 20000, value: null }]);
    expect(edits.map((edit) => edit.removedImages)).toEqual([['x=s640']]);
  });

  it('ignores the size options of an image', () => {
    expect(getPostEdits([images(1, 'x=s640'), images(20000, 'x=s800-c')])).toEqual([]);
  });

  it('ignores a changed video status', () => {
    expect(getPostEdits([video(1, 'UPCOMING'), video(20000, 'LIVE')])).toEqual([]);
  });

  it('joins a text and an image change of one fetch', () => {
    const edits = getPostEdits([
      text(1, 'a'),
      images(2, 'x=s640'),
      text(20000, 'b'),
      images(20025, 'z=s640'),
    ]);
    expect(edits).toHaveLength(1);
    expect(edits[0].text).toBeDefined();
    expect(edits[0].addedImages).toEqual(['z=s640']);
    expect(edits[0].removedImages).toEqual(['x=s640']);
  });

  it('returns the newest edit first', () => {
    const edits = getPostEdits([text(1, 'a'), text(20000, 'b'), text(40000, 'c')]);
    expect(edits.map((edit) => edit.seen_at)).toEqual([40000, 20000]);
  });
});
