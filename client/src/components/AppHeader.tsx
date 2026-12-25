import { ActionIcon, Divider, Drawer, Group, Indicator } from '@mantine/core';
import { IconBell, IconBellFilled, IconBellOff, IconFilter, IconHome, IconRefresh, IconSettings } from '@tabler/icons-react';
import { useCallback } from 'react';
import { useData } from '../context/DataContext';
import { usePermission } from '../context/PermissionContext';
import type { NotificationFilter } from '../interfaces/notification.interface';
import { getChannelLabel } from '../utils/channel.util';
import FilterContent from './FilterContent';
import SettingsContent from './SettingsContent';

/** The drawer that is open. Only one can be open. */
export type DrawerName = 'settings' | 'filter' | undefined;

interface Props {
  openDrawer: DrawerName;
  onDrawerChange: (name: DrawerName) => void;
  onFilterChange: (filter: NotificationFilter) => void;
  onReload: () => void;
}

const getNotificationColor = (permission: NotificationPermission) => {
  if (permission === 'granted') return 'green';
  if (permission === 'denied') return 'red';
  return 'blue';
};

const getNotificationIcon = (permission: NotificationPermission) => {
  if (permission === 'granted') return <IconBellFilled size={18} />;
  if (permission === 'denied') return <IconBellOff size={18} />;
  return <IconBell size={18} />;
};

export default function AppHeader(props: Props) {
  const {
    openDrawer,
    onDrawerChange,
    onFilterChange,
    onReload,
  } = props;

  const { notificationPermission, setNotificationPermission } = usePermission();
  const { accounts, channels, filter, newNotificationIds, resetNewNotificationIds } = useData();
  const newCount = newNotificationIds.size;

  const toggleNotif = useCallback(() => {
    if (!('Notification' in window)) return;
    if (notificationPermission === 'granted') return;
    if (notificationPermission === 'denied') return;
    Notification.requestPermission().then((p) => {
      setNotificationPermission(p);
    });
  }, [notificationPermission, setNotificationPermission]);

  const notificationLabel = (() => {
    if (!('Notification' in window)) return 'unsupported';
    if (notificationPermission === 'granted') return 'granted';
    if (notificationPermission === 'denied') return 'denied';
    return 'enable notifications?';
  })();

  const { ownerId, channelId, isPost } = filter;
  const ownerName = accounts.find((account) => account.id === ownerId)?.name ?? ownerId;
  const channel = channels.find((item) => item.id === channelId);
  const activeFilters = [
    ownerName,
    channel ? getChannelLabel(channel) : channelId,
    isPost === undefined ? undefined : (isPost ? 'post only' : 'post exclude'),
  ].filter(Boolean).join(', ');
  const filterLabel = activeFilters ? `Filter: ${activeFilters} (Ctrl+/)` : 'Filter (Ctrl+/)';

  const onResetNewCount = useCallback(() => {
    resetNewNotificationIds();
  }, [resetNewNotificationIds]);

  return (
    <Group h="100%" gap="sm" px={{ base: 'sm', sm: 'md' }} wrap="nowrap">
      <ActionIcon
        component="a"
        href="/"
        variant="subtle"
        color="blue"
        size="lg"
        title="Home"
      >
        <IconHome size={22} />
      </ActionIcon>

      <ActionIcon
        variant="outline"
        color={getNotificationColor(notificationPermission)}
        size="lg"
        onClick={toggleNotif}
        title={notificationLabel}
      >
        {getNotificationIcon(notificationPermission)}
      </ActionIcon>

      <ActionIcon
        variant="outline"
        color="blue"
        size="lg"
        onClick={() => onDrawerChange('settings')}
        title="Settings (Ctrl+,)"
      >
        <IconSettings size={18} />
      </ActionIcon>

      <ActionIcon
        variant={activeFilters ? 'filled' : 'outline'}
        color="blue"
        size="lg"
        onClick={() => onDrawerChange('filter')}
        title={filterLabel}
      >
        <IconFilter size={18} />
      </ActionIcon>

      <Drawer
        opened={openDrawer === 'settings'}
        onClose={() => onDrawerChange(undefined)}
        title="Settings"
        position="right"
        size="xs"
      >
        <Divider mb="md" />
        <SettingsContent />
      </Drawer>

      <Drawer
        opened={openDrawer === 'filter'}
        onClose={() => onDrawerChange(undefined)}
        title="Filter"
        size="xs"
      >
        <Divider mb="md" />
        <FilterContent onFilterChange={onFilterChange} />
      </Drawer>

      <Group gap="sm" ml="auto" wrap="nowrap">
        <ActionIcon
          variant="subtle"
          color="blue"
          size="lg"
          onClick={onReload}
          title="Reload (R)"
        >
          <IconRefresh size={18} />
        </ActionIcon>

        <Indicator
          processing
          disabled={newCount === 0}
          offset={4}
        >
          <ActionIcon
            variant="subtle"
            color="blue"
            size="lg"
            onClick={onResetNewCount}
            title="New notifications"
          >
            <IconBell size={18} />
          </ActionIcon>
        </Indicator>
      </Group>
    </Group>
  );
}
