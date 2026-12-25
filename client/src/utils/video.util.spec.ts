import { getVideoLabel } from './video.util';

describe('getVideoLabel', () => {
  it('returns the video length', () => {
    expect(getVideoLabel([
      { type: 'ThumbnailOverlayTimeStatus', text: '4:28:23' },
    ])).toBe('4:28:23');
  });

  it('skips the other overlays', () => {
    expect(getVideoLabel([
      { type: 'ThumbnailOverlayNowPlaying', text: 'Now playing' },
      { type: 'ThumbnailOverlayTimeStatus', text: 'LIVE' },
    ])).toBe('LIVE');
  });

  it('returns undefined when no status is saved', () => {
    expect(getVideoLabel()).toBeUndefined();
    expect(getVideoLabel([])).toBeUndefined();
  });
});
