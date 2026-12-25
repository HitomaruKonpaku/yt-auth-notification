import { Anchor, Avatar, Center, Group, Image, Loader, Stack, Table, Text } from '@mantine/core';
import { DateTime } from 'luxon';
import { useEffect, useState } from 'react';
import { Trans, useTranslation } from 'react-i18next';
import { fetchNotification } from '../api';
import type { NotificationItem } from '../interfaces/notification.interface';
import { getPostPageUrl, getYoutubeChannelUrl, getYoutubeCommentUrl, getYoutubeThumbnailUrl, getYoutubeVideoUrl } from '../utils/link.util';
import PageLayout from './PageLayout';

interface Props {
  id: string;
}

/** Fields that hold a time in milliseconds. */
const TIME_KEYS = [
  'sent_at',
  'created_at',
  'updated_at',
];

/**
 * Formats a time for the page.
 *
 * @param value - time in milliseconds
 * @returns the local date and time
 */
const formatTime = (value: number): string => DateTime.fromMillis(value).toFormat('yyyy-MM-dd HH:mm:ss');

/**
 * Gets the link of a field value.
 *
 * @param key - field name
 * @param value - field value
 * @param item - the notification, because a comment link also needs the video
 * @returns the URL, or undefined when the field has no link
 */
const getFieldUrl = (key: string, value: string, item: NotificationItem): string | undefined => {
  if (key === 'owner_id' || key === 'channel_id') {
    return getYoutubeChannelUrl(value);
  }
  if (key === 'video_id') {
    return getYoutubeVideoUrl(value);
  }
  if (key === 'post_id') {
    return getPostPageUrl(value);
  }
  if (key === 'linked_comment_id') {
    return item.video_id ? getYoutubeCommentUrl(item.video_id, value) : undefined;
  }
  return key === 'thumbnail_url' ? value : undefined;
};

/**
 * Value cell of the field table.
 *
 * @param props - `name` and `value` of the field, and `item` with all fields
 * @returns the value, as a link when the field has one
 */
function FieldValue({ name, value, item }: { name: string; value: unknown; item: NotificationItem }) {
  if (value === null || value === undefined || value === '') {
    return <Text size="xs" ff="monospace" c="dimmed">-</Text>;
  }

  const text = String(value);
  if (TIME_KEYS.includes(name)) {
    return <Text size="xs" ff="monospace">{text} ({formatTime(Number(value))})</Text>;
  }

  const url = getFieldUrl(name, text, item);
  if (!url) {
    return <Text size="xs" ff="monospace" style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{text}</Text>;
  }
  return (
    <Anchor href={url} target="_blank" rel="noopener noreferrer" size="xs" ff="monospace" display="block" w="fit-content" style={{ overflowWrap: 'anywhere' }}>
      {text}
    </Anchor>
  );
}

/**
 * Page of one saved notification, with all its fields.
 *
 * @param props - `id` of the notification
 * @returns the page
 */
export default function NotificationPage({ id }: Props) {
  const { t } = useTranslation();
  const [item, setItem] = useState<NotificationItem | null>();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    document.title = id;
    fetchNotification(id).then(setItem).catch((err) => {
      console.error('load notification failed:', err);
      setFailed(true);
    });
  }, [id]);

  const body = (() => {
    if (failed) {
      return <Text size="sm" c="red">{t('Notification.LoadFailed')}</Text>;
    }
    if (item === undefined) {
      return <Center py="xl"><Loader /></Center>;
    }
    if (item === null) {
      return (
        <Text size="sm" c="dimmed">
          <Trans
            i18nKey="Notification.NotFound"
            values={{ id }}
            components={{ id: <Text span inherit ff="monospace" /> }}
          />
        </Text>
      );
    }
    // Names that start with "_" are made by the server, not saved
    const fields = Object.entries(item).filter(([name]) => !name.startsWith('_'));
    return (
      <Stack gap="md">
        <Group gap="sm" align="flex-start" wrap="nowrap">
          <Avatar src={item.thumbnail_url} radius="md" size="lg" />
          <Stack gap={4} style={{ flex: 1, minWidth: 0 }}>
            <Text size="sm" dir="auto" ta="justify" style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{item.message}</Text>
            <Text size="xs" ff="monospace">{formatTime(item.sent_at)}</Text>
          </Stack>
          {item.video_id && (
            <Image
              src={getYoutubeThumbnailUrl(item.video_id)}
              alt={t('Notification.VideoThumbnail')}
              w={96}
              h={48}
              radius="sm"
              fit="cover"
              referrerPolicy="no-referrer"
            />
          )}
        </Group>
        <Table withTableBorder highlightOnHover highlightOnHoverColor="dark.4">
          <Table.Tbody>
            {fields.map(([name, value]) => (
              <Table.Tr key={name}>
                <Table.Th w={160}><Text size="xs" ff="monospace">{name}</Text></Table.Th>
                <Table.Td><FieldValue name={name} value={value} item={item} /></Table.Td>
              </Table.Tr>
            ))}
          </Table.Tbody>
        </Table>
      </Stack>
    );
  })();

  return (
    <PageLayout youtubeUrl={item?._url}>
      {body}
    </PageLayout>
  );
}
