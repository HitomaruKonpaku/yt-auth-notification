import { Anchor, Avatar, Center, Group, Image, Loader, Progress, Stack, Text } from '@mantine/core';
import { DateTime } from 'luxon';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { fetchNotifications, fetchPost } from '../api';
import type { Post, PostAttachment, PostText } from '../interfaces/post.interface';
import { getDisplayImageUrl, getOriginalImageUrl } from '../utils/image.util';
import { getYoutubePostUrl, resolveYoutubeUrl } from '../utils/link.util';
import { getPostImageUrls } from '../utils/post.util';
import PageLayout from './PageLayout';
import PostCarousel from './PostCarousel';
import PostChanges from './PostChanges';
import PostVideo from './PostVideo';

interface Props {
  id: string;
}

function PostContent({ content }: { content: PostText }) {
  const runs = content.runs ?? [{ text: content.text ?? '' }];
  return (
    <Text size="sm" dir="auto" ta="justify" style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
      {runs.map((run, index) => {
        const url = resolveYoutubeUrl(run.endpoint?.metadata?.url);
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
  const { t } = useTranslation();
  if (!src) {
    return null;
  }
  return (
    <Anchor href={getOriginalImageUrl(src)} target="_blank" rel="noopener noreferrer">
      <Image src={getDisplayImageUrl(src)} alt={t('Post.Image.Single')} radius="sm" mah="70vh" fit="contain" referrerPolicy="no-referrer" />
    </Anchor>
  );
}

function PostAttachmentView({ attachment }: { attachment: PostAttachment }) {
  const { t } = useTranslation();
  if (attachment.type === 'BackstageImage' || attachment.type === 'PostMultiImage') {
    const urls = getPostImageUrls(attachment);
    return urls.length > 1 ? <PostCarousel urls={urls} /> : <PostImage src={urls[0]} />;
  }

  if (attachment.type === 'Video' && attachment.video_id) {
    return <PostVideo video={attachment} />;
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

  return <Text size="sm" c="dimmed">{t('Post.UnknownAttachment', { type: attachment.type })}</Text>;
}

export default function PostPage({ id }: Props) {
  const { t } = useTranslation();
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
      return <Text size="sm" c="red">{t('Post.LoadFailed')}</Text>;
    }
    if (post === undefined) {
      return <Center py="xl"><Loader /></Center>;
    }
    if (!post?.content && !post?.attachment) {
      return (
        <Stack gap="xs">
          {message && <Text size="sm">{message}</Text>}
          <Text size="sm" c="dimmed">{t('Post.ContentNotSaved')}</Text>
        </Stack>
      );
    }
    return (
      <Stack gap="md">
        {post.content && <PostContent content={post.content} />}
        {post.attachment && <PostAttachmentView attachment={post.attachment} />}
        {post.type === 'SharedPost' && (
          <Text size="sm" c="dimmed">{t('Post.SharedPostNotSaved')}</Text>
        )}
        <PostChanges history={post.history ?? []} />
      </Stack>
    );
  })();

  const header = post && (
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
  );

  return (
    <PageLayout header={header} youtubeUrl={getYoutubePostUrl(id)}>
      {body}
    </PageLayout>
  );
}
