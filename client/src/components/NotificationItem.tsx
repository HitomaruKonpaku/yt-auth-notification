import { ActionIcon, Anchor, Avatar, Group, Image, Indicator, Menu, Stack, Text } from '@mantine/core';
import { useHover } from '@mantine/hooks';
import { IconClock, IconDotsVertical } from '@tabler/icons-react';
import { DateTime } from 'luxon';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useConfig } from '../context/ConfigContext';
import { useData } from '../context/DataContext';
import type { NotificationItem as NotifItem } from '../interfaces/notification.interface';
import { getNotificationPageUrl, getPostPageUrl, getYoutubeThumbnailUrl } from '../utils/link.util';

interface Props {
  item: NotifItem;
}

export default function NotificationItem({ item }: Props) {
  const { t } = useTranslation();
  const { hovered, ref } = useHover();
  const { useAbsoluteTime, showOwnerProfile, openOnYoutube } = useConfig();
  const { accounts, newNotificationIds, dismissNewNotificationId } = useData();
  const isNew = newNotificationIds.has(item.id);
  const owner = item.owner_id ? accounts.find((a) => a.id === item.owner_id) : null;
  const postUrl = item.post_id ? getPostPageUrl(item.post_id) : undefined;
  const url = postUrl && !openOnYoutube ? postUrl : item._url;
  // The menu gives the place that a click on the row does not open
  const menuUrl = openOnYoutube ? postUrl : item._url;
  const [, setTick] = useState(0);

  useEffect(() => {
    const onVisible = () => { if (document.visibilityState === 'visible') setTick((tick) => tick + 1); };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, []);

  const timeDisplay = useAbsoluteTime
    ? DateTime.fromMillis(item.sent_at).toFormat('yyyy-MM-dd HH:mm:ss')
    : DateTime.fromMillis(item.sent_at).toRelative();

  const content = (
    <Group
      ref={ref}
      gap="sm"
      align="flex-start"
      py="sm"
      px="md"
      wrap="nowrap"
      bg={hovered ? 'dark.4' : undefined}
    >
      <Indicator
        processing
        position="middle-start"
        offset={-9}
        disabled={!isNew}
        size={11}
        withBorder
        zIndex={0}
      >
        <Avatar src={item.thumbnail_url} radius="md" size="lg" />
      </Indicator>
      <Stack gap={4} style={{ flex: 1, minWidth: 0 }}>
        <Text size="sm" ta="justify">{item.message}</Text>
        <Group gap={6}>
          <IconClock size={16} />
          <Text size="xs" ff="monospace">{timeDisplay}</Text>
        </Group>
        {showOwnerProfile && owner && (
          <Group gap={6}>
            <Avatar src={owner.thumbnail_url} size={16} />
            <Text size="xs" ff="monospace">{owner.handle}</Text>
          </Group>
        )}
      </Stack>
      {item.video_id && (
        <Image
          src={getYoutubeThumbnailUrl(item.video_id)}
          w={96}
          h={48}
          radius="sm"
          fit="cover"
          referrerPolicy="no-referrer"
        />
      )}
      <Menu>
        <Menu.Target>
          <ActionIcon variant="subtle" size="lg" radius="lg" onClick={(e) => { e.preventDefault(); }}>
            <IconDotsVertical size={24} />
          </ActionIcon>
        </Menu.Target>
        <Menu.Dropdown>
          <Menu.Item onClick={() => { navigator.clipboard.writeText(item.id); }}>
            {t('Notification.Menu.CopyId')}
          </Menu.Item>
          <Menu.Item component="a" href={getNotificationPageUrl(item.id)} target="_blank" rel="noopener">
            {t('Notification.Menu.ViewNotification')}
          </Menu.Item>
          {postUrl && menuUrl && (
            <Menu.Item component="a" href={menuUrl} target="_blank" rel="noopener">
              {t(openOnYoutube ? 'Notification.Menu.ViewPost' : 'Common.OpenOnYoutube')}
            </Menu.Item>
          )}
        </Menu.Dropdown>
      </Menu>
    </Group>
  );

  if (url) {
    return (
      <Anchor
        href={url}
        target="_blank"
        rel="noopener"
        underline="never"
        c="inherit"
        onClick={() => dismissNewNotificationId(item.id)}
      >
        {content}
      </Anchor>
    );
  }
  return (
    <div onClick={() => dismissNewNotificationId(item.id)} style={{ cursor: 'pointer' }}>
      {content}
    </div>
  );
}
