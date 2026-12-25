import { Group, Pagination, Text } from '@mantine/core';
import { useTranslation } from 'react-i18next';
import { calcTotalPages } from '../utils/paging.util';

interface Props {
  offset: number;
  limit: number;
  total: number;
  onGoTo: (offset: number) => void;
}

export default function AppFooter({ offset, limit, total, onGoTo }: Props) {
  const { t } = useTranslation();
  const page = Math.floor(offset / limit) + 1;
  const totalPages = calcTotalPages(total, limit);
  const startItem = total === 0 ? 0 : offset + 1;
  const endItem = Math.min(offset + limit, total);

  const goToPage = (p: number) => onGoTo((p - 1) * limit);

  return (
    <Group justify="center" h="100%" px={{ base: 'sm', sm: 'md' }}>
      <Pagination.Root
        total={totalPages}
        value={page}
        disabled={!total}
        onChange={goToPage}
      >
        <Group gap="xs">
          <Pagination.First title={t('Footer.FirstPage')} />
          <Pagination.Previous title={t('Footer.PreviousPage')} />
          <Text size="sm" ff="monospace" mx="xs" style={{ minWidth: 100, textAlign: 'center' }}>
            {startItem}&ndash;{endItem} / {total}
          </Text>
          <Pagination.Next title={t('Footer.NextPage')} />
          <Pagination.Last title={t('Footer.LastPage')} />
        </Group>
      </Pagination.Root>
    </Group>
  );
}
