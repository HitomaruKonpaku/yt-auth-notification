import { Anchor, Badge, Image, Stack, Text } from '@mantine/core';
import { IconPlayerPlayFilled } from '@tabler/icons-react';
import { getYoutubeVideoUrl } from '../utils/link.util';
import { getVideoLabel } from '../utils/video.util';
import type { PostAttachment } from '../interfaces/post.interface';

interface Props {
  video: PostAttachment;
}

/**
 * Shows the video of a post as a thumbnail with a play button. A click opens the video on YouTube.
 *
 * @param props - `video` is the saved video attachment
 * @returns the video link
 */
export default function PostVideo({ video }: Props) {
  const label = getVideoLabel(video.thumbnail_overlays);

  return (
    <Anchor
      href={getYoutubeVideoUrl(video.video_id!)}
      target="_blank"
      rel="noopener noreferrer"
      c="inherit"
    >
      <Stack gap="xs">
        <div className="post-video__stage">
          <Image src={video.thumbnails?.[0]?.url} alt="" radius="sm" referrerPolicy="no-referrer" />
          <div className="post-video__play">
            <IconPlayerPlayFilled size={32} aria-hidden />
          </div>
          {label && (
            <Badge className="post-video__label" color="dark" radius="sm" ff="monospace">{label}</Badge>
          )}
        </div>
        <Text size="sm" fw={500}>{video.title?.text}</Text>
      </Stack>
    </Anchor>
  );
}
