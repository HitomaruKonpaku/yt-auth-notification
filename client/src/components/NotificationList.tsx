import { Center, Divider, Stack, Text } from '@mantine/core';
import { useTranslation } from 'react-i18next';
import { useData } from '../context/DataContext';
import NotificationItem from './NotificationItem';

export default function NotificationList() {
  const { t } = useTranslation();
  const { notifications } = useData();

  if (notifications.length === 0) {
    return (
      <Center py="xl">
        <Text c="dimmed">{t('Notification.Empty')}</Text>
      </Center>
    );
  }

  return (
    <Stack gap={0}>
      {notifications.map((item) => (
        <div key={item.id} data-id={item.id}>
          <NotificationItem item={item} />
          <Divider />
        </div>
      ))}
    </Stack>
  );
}
