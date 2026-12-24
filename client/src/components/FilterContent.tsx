import { Avatar, Button, Checkbox, Menu, Stack, Text } from '@mantine/core';
import { IconCheck, IconChevronDown, IconList, IconX } from '@tabler/icons-react';
import { useData } from '../context/DataContext';

interface Props {
  onFilterChange: (channelId: string | null, isPost: boolean | undefined) => void;
}

/**
 * Gets the state after a click on the post checkbox: all, post only, post exclude, then all again.
 *
 * @param isPost - the current state, `undefined` for all
 * @returns the next state
 */
const getNextIsPost = (isPost?: boolean): boolean | undefined => {
  if (isPost === undefined) {
    return true;
  }
  return isPost ? false : undefined;
};

/**
 * Gets the text of a post filter state.
 *
 * @param isPost - the state, `undefined` for all
 * @returns the text
 */
const getPostLabel = (isPost?: boolean): string => {
  if (isPost === undefined) {
    return 'All notifications';
  }
  return isPost ? 'Post only' : 'Post exclude';
};

/**
 * Content of the filter drawer.
 *
 * @param props - `onFilterChange` gets the new author and post filters
 * @returns the filter controls
 */
export default function FilterContent({ onFilterChange }: Props) {
  const { accounts, selectedChannelId, isPost } = useData();
  const selected = accounts.find((account) => account.id === selectedChannelId);
  const label = selected?.handle ?? selectedChannelId ?? 'ALL';

  return (
    <Stack gap="md">
      <Menu shadow="md" width="target" transitionProps={{ transition: 'fade-up' }}>
        <Menu.Target>
          <Button
            variant="default"
            size="md"
            fullWidth
            justify="space-between"
            aria-label={`Author: ${label}`}
            leftSection={selected ? <Avatar src={selected.thumbnail_url} size={22} /> : <IconList size={22} />}
            rightSection={<IconChevronDown size={18} />}
          >
            <Text size="sm" ff="monospace" truncate>
              {label}
            </Text>
          </Button>
        </Menu.Target>
        <Menu.Dropdown>
          <Menu.Item
            onClick={() => onFilterChange(null, isPost)}
            bg={selectedChannelId === null ? 'blue' : undefined}
            leftSection={<IconList size={22} />}
          >
            <Text size="sm" ff="monospace">ALL</Text>
          </Menu.Item>
          {accounts.map((account) => (
            <Menu.Item
              key={account.id}
              onClick={() => onFilterChange(account.id, isPost)}
              leftSection={<Avatar src={account.thumbnail_url} size={22} />}
              bg={selectedChannelId === account.id ? 'blue' : undefined}
            >
              <div>
                <Text size="xs" ff="monospace" fw={500}>{account.handle}</Text>
                <Text size="xs" ff="monospace">{account.name}</Text>
              </div>
            </Menu.Item>
          ))}
        </Menu.Dropdown>
      </Menu>

      <Checkbox
        label={getPostLabel(isPost)}
        checked={isPost === true}
        indeterminate={isPost === false}
        color={isPost === false ? 'red' : 'blue'}
        icon={({ indeterminate, className }) => (indeterminate ? <IconX className={className} /> : <IconCheck className={className} />)}
        onChange={() => onFilterChange(selectedChannelId, getNextIsPost(isPost))}
      />
    </Stack>
  );
}
