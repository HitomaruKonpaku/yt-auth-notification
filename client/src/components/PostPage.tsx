import { ActionIcon, Anchor, Avatar, Center, Container, Group, Image, Loader, MantineProvider, Progress, Stack, Text } from '@mantine/core';
import { IconExternalLink, IconHome } from '@tabler/icons-react';
import { DateTime } from 'luxon';
import { useEffect, useState } from 'react';
import { fetchNotifications, fetchPost, type Post, type PostAttachment, type PostText } from '../api';
import { getDisplayImageUrl, getOriginalImageUrl } from '../image';
import { theme } from '../theme';
import PostCarousel from './PostCarousel';

interface Props {
  id: string;
}

const YOUTUBE_URL = 'https://www.youtube.com';

/**
 * Resolves a post link. YouTube saves its own links as relative paths.
 * @returns the absolute URL, or undefined when it is not a web link
 */
const resolveUrl = (url?: string): string | undefined => {
  if (!url || !URL.canParse(url, YOUTUBE_URL)) {
    return undefined;
  }
  const resolved = new URL(url, YOUTUBE_URL);
  return ['http:', 'https:'].includes(resolved.protocol) ? resolved.toString() : undefined;
};

function PostContent({ content }: { content: PostText }) {
  const runs = content.runs ?? [{ text: content.text ?? '' }];
  return (
    <Text size="sm" dir="auto" ta="justify" style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
      {runs.map((run, index) => {
        const url = resolveUrl(run.endpoint?.metadata?.url);
        if (!url) {
          return <span key={index}>{run.text}</span>;
        }
        return (
          <Anchor key={index} href={url} target="_blank" rel="noopener noreferrer" inherit>
            {run.text}
          </Anchor>
        );
      })}
    </Text>
  );
}

function PostImage({ src }: { src?: string }) {
  if (!src) {
    return null;
  }
  return (
    <Anchor href={getOriginalImageUrl(src)} target="_blank" rel="noopener noreferrer">
      <Image src={getDisplayImageUrl(src)} alt="Post image" radius="sm" mah="70vh" fit="contain" referrerPolicy="no-referrer" />
    </Anchor>
  );
}

function PostAttachmentView({ attachment }: { attachment: PostAttachment }) {
  if (attachment.type === 'BackstageImage') {
    return <PostImage src={attachment.image?.[0]?.url} />;
  }

  if (attachment.type === 'PostMultiImage') {
    const urls = (attachment.images ?? []).flatMap((image) => image.image?.[0]?.url ?? []);
    return urls.length > 1 ? <PostCarousel urls={urls} /> : <PostImage src={urls[0]} />;
  }

  if (attachment.type === 'Video' && attachment.video_id) {
    return (
      <Anchor
        href={`${YOUTUBE_URL}/watch?v=${attachment.video_id}`}
        target="_blank"
        rel="noopener noreferrer"
        c="inherit"
      >
        <Stack gap="xs">
          <Image src={attachment.thumbnails?.[0]?.url} alt="" radius="sm" referrerPolicy="no-referrer" />
          <Text size="sm" fw={500}>{attachment.title?.text}</Text>
        </Stack>
      </Anchor>
    );
  }

  if (attachment.type === 'Poll') {
    return (
      <Stack gap="sm">
        {attachment.choices?.map((choice, index) => (
          <Stack key={index} gap={4}>
            <Group justify="space-between" wrap="nowrap">
              <Text size="sm">{choice.text?.text}</Text>
              <Text size="xs" ff="monospace">{choice.vote_percentage_if_not_selected?.text}</Text>
            </Group>
            <Progress value={(choice.vote_ratio_if_not_selected ?? 0) * 100} aria-label={choice.text?.text} />
          </Stack>
        ))}
        <Text size="xs" c="dimmed">{attachment.total_votes?.text}</Text>
      </Stack>
    );
  }

  return <Text size="sm" c="dimmed">This attachment type cannot be shown here: {attachment.type}</Text>;
}

export default function PostPage({ id }: Props) {
  const [post, setPost] = useState<Post | null>();
  const [message, setMessage] = useState<string>();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const load = async () => {
      const data = await fetchPost(id);
      if (!data?.content && !data?.attachment) {
        const { items } = await fetchNotifications({ limit: 1, offset: 0, postId: id });
        setMessage(items[0]?.message);
      }
      setPost(data);
      document.title = data?.channel?.name ?? id;
    };
    load().catch((err) => {
      console.error('load post failed:', err);
      setFailed(true);
    });
  }, [id]);

  const publishedAt = post?.published_at ?? post?.created_at;

  const body = (() => {
    if (failed) {
      return <Text size="sm" c="red">The post could not be loaded.</Text>;
    }
    if (post === undefined) {
      return <Center py="xl"><Loader /></Center>;
    }
    if (!post?.content && !post?.attachment) {
      return (
        <Stack gap="xs">
          {message && <Text size="sm">{message}</Text>}
          <Text size="sm" c="dimmed">The content of this post is not saved.</Text>
        </Stack>
      );
    }
    return (
      <Stack gap="md">
        {post.content && <PostContent content={post.content} />}
        {post.attachment && <PostAttachmentView attachment={post.attachment} />}
        {post.type === 'SharedPost' && (
          <Text size="sm" c="dimmed">This post shares a different post, which is not saved.</Text>
        )}
      </Stack>
    );
  })();

  return (
    <MantineProvider defaultColorScheme="dark" theme={theme}>
      <Container maw={800} p="md">
        <Stack gap="md">
          <Group gap="sm" wrap="nowrap">
            <ActionIcon component="a" href="/" variant="subtle" color="blue" size="lg" title="Home">
              <IconHome size={22} />
            </ActionIcon>
            {post && (
              <>
                <Avatar src={post.channel?.thumbnail_url} radius="md" />
                <div>
                  <Text size="sm" fw={500} lineClamp={1}>{post.channel?.name ?? post.channel_id}</Text>
                  {publishedAt && (
                    <Text size="xs" ff="monospace">
                      {DateTime.fromMillis(publishedAt).toFormat('yyyy-MM-dd HH:mm:ss')}
                    </Text>
                  )}
                </div>
              </>
            )}
            <ActionIcon
              component="a"
              href={`${YOUTUBE_URL}/post/${id}`}
              target="_blank"
              rel="noopener noreferrer"
              variant="subtle"
              color="blue"
              size="lg"
              ml="auto"
              title="Open on YouTube"
              aria-label="Open on YouTube"
            >
              <IconExternalLink size={22} />
            </ActionIcon>
          </Group>
          {body}
        </Stack>
      </Container>
    </MantineProvider>
  );
}
