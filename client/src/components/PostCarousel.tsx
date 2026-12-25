import { Carousel } from '@mantine/carousel';
import { Badge, Image, UnstyledButton } from '@mantine/core';
import { useHotkeys, useReducedMotion, useViewportSize } from '@mantine/hooks';
import type { EmblaCarouselType } from 'embla-carousel';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { getDisplayImageUrl, getOriginalImageUrl } from '../utils/image.util';

interface Props {
  urls: string[];
}

/** Embla speed, not ms. This value moves 1 image in about 300 ms. */
const MOVE_DURATION = 17;

/**
 * Shows the images of a post one at a time in a loop, with a row of small images below.
 *
 * @param props - `urls` has the saved image URLs
 * @returns the carousel
 */
export default function PostCarousel({ urls }: Props) {
  const { t } = useTranslation();
  const [index, setIndex] = useState(0);
  const { width } = useViewportSize();
  const reducedMotion = useReducedMotion();
  const emblaRef = useRef<EmblaCarouselType>(undefined);
  const thumbnailsRef = useRef<HTMLDivElement>(null);

  // Keep the active small image in the center of its row
  useEffect(() => {
    const thumbnails = thumbnailsRef.current;
    const active = thumbnails?.children[index] as HTMLElement | undefined;
    if (thumbnails && active) {
      thumbnails.scrollTo({ left: active.offsetLeft - (thumbnails.clientWidth - active.offsetWidth) / 2 });
    }
  }, [index, width]);

  // The keys of Carousel work only when it has the focus
  useHotkeys([
    ['ArrowLeft', () => emblaRef.current?.scrollPrev()],
    ['ArrowRight', () => emblaRef.current?.scrollNext()],
  ]);

  return (
    <div className="post-carousel" role="group" aria-label={t('Post.Image.Group')}>
      <div className="post-carousel__stage">
        <Carousel
          height="min(60vh, 100vw)"
          controlSize={34}
          withKeyboardEvents={false}
          emblaOptions={{ loop: true, duration: reducedMotion ? 0 : MOVE_DURATION }}
          getEmblaApi={(embla) => { emblaRef.current = embla; }}
          onSlideChange={setIndex}
          previousControlProps={{ title: t('Post.Image.PreviousHotkey'), 'aria-label': t('Post.Image.Previous') }}
          nextControlProps={{ title: t('Post.Image.NextHotkey'), 'aria-label': t('Post.Image.Next') }}
        >
          {urls.map((url, urlIndex) => (
            <Carousel.Slide key={urlIndex}>
              <a
                className="post-carousel__link"
                href={getOriginalImageUrl(url)}
                target="_blank"
                rel="noopener noreferrer"
                tabIndex={urlIndex === index ? undefined : -1}
              >
                <img src={getDisplayImageUrl(url)} alt={t('Post.Image.Numbered', { number: urlIndex + 1 })} referrerPolicy="no-referrer" />
              </a>
            </Carousel.Slide>
          ))}
        </Carousel>
        <Badge className="post-carousel__count" color="dark" ff="monospace">{index + 1}/{urls.length}</Badge>
      </div>
      <div className="post-carousel__thumbnails" ref={thumbnailsRef}>
        {urls.map((url, urlIndex) => (
          <UnstyledButton
            key={urlIndex}
            className="post-carousel__thumbnail"
            aria-label={t('Post.Image.Show', { number: urlIndex + 1 })}
            aria-current={urlIndex === index}
            onClick={() => emblaRef.current?.scrollTo(urlIndex)}
          >
            <Image src={url} alt="" w={64} h={64} radius="sm" referrerPolicy="no-referrer" />
          </UnstyledButton>
        ))}
      </div>
    </div>
  );
}
