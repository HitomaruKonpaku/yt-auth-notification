import { Avatar, Button, Checkbox, CloseButton, Group, Menu, Select, Stack, Text } from '@mantine/core';
import { IconCheck, IconChevronDown, IconList, IconX } from '@tabler/icons-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { readFilter, saveFilter, useData } from '../context/DataContext';
import type { NotificationChannel, NotificationFilter } from '../interfaces/notification.interface';
import { addRecentChannelId, getChannelLabel, searchChannels, splitRecentChannels } from '../utils/channel.util';

interface Props {
  onFilterChange: (filter: NotificationFilter) => void;
}

/**
 * Makes an option of the channel filter.
 *
 * @param channel - the channel
 * @returns the option
 */
const getChannelOption = (channel: NotificationChannel) => ({ value: channel.id, label: getChannelLabel(channel) });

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
 * Gets the text key of a post filter state.
 *
 * @param isPost - the state, `undefined` for all
 * @returns the text key
 */
const getPostLabelKey = (isPost?: boolean) => {
  if (isPost === undefined) {
    return 'Filter.Post.All';
  }
  return isPost ? 'Filter.Post.Only' : 'Filter.Post.Exclude';
};

/**
 * Content of the filter drawer.
 *
 * @param props - `onFilterChange` gets all filters after a change
 * @returns the filter controls
 */
export default function FilterContent({ onFilterChange }: Props) {
  const { t } = useTranslation();
  const { accounts, channels, filter } = useData();
  const { ownerId, channelId, isPost } = filter;
  const selected = accounts.find((account) => account.id === ownerId);
  const label = selected?.handle ?? ownerId ?? t('Filter.Owner.All');
  const selectedChannel = channels.find((channel) => channel.id === channelId);

  const [recentIds, setRecentIds] = useState(() => readFilter().recentChannels);

  const channelOptions = channels.map(getChannelOption);
  // A channel from the URL can be missing in the list, but the control must show that the filter is on
  if (channelId && !selectedChannel) {
    channelOptions.push({ value: channelId, label: channelId });
  }

  const changeChannel = (value: string | null) => {
    if (value) {
      const ids = addRecentChannelId(recentIds, value);
      setRecentIds(ids);
      saveFilter({ recentChannels: ids });
    }
    onFilterChange({ ...filter, channelId: value });
  };

  const clearRecentChannels = () => {
    setRecentIds([]);
    saveFilter({ recentChannels: [] });
  };

  const recentLabel = (
    <>
      {t('Filter.Channel.Recent')}
      <CloseButton
        size={32}
        iconSize={14}
        ml="xs"
        // A larger click zone, without a higher line
        my={-6}
        mr={-8}
        // The label is a flex row with its line as the last item, this puts the button after the line
        style={{ order: 1 }}
        aria-label={t('Filter.Channel.ClearRecent')}
        title={t('Filter.Channel.ClearRecent')}
        // Keeps the focus in the search field, so that the list stays open
        onMouseDown={(event) => event.preventDefault()}
        onClick={clearRecentChannels}
      />
    </>
  );

  const filterChannels = (search: string, limit: number) => {
    const { recent, others } = splitRecentChannels(channels, recentIds, limit);
    if (search.trim() || !recent.length) {
      return searchChannels(channels, search, limit).map(getChannelOption);
    }
    return [
      { group: recentLabel, items: recent.map(getChannelOption) },
      { group: t('Filter.Channel.MostNotifications'), items: others.map(getChannelOption) },
    ];
  };

  return (
    <Stack gap="md">
      <Menu shadow="md" width="target" transitionProps={{ transition: 'fade-up' }}>
        <Menu.Target>
          <Button
            variant="default"
            size="md"
            fullWidth
            justify="space-between"
            aria-label={t('Filter.Owner.Label', { name: label })}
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
            onClick={() => onFilterChange({ ...filter, ownerId: null })}
            bg={ownerId === null ? 'blue' : undefined}
            leftSection={<IconList size={22} />}
          >
            <Text size="sm" ff="monospace">{t('Filter.Owner.All')}</Text>
          </Menu.Item>
          {accounts.map((account) => (
            <Menu.Item
              key={account.id}
              onClick={() => onFilterChange({ ...filter, ownerId: account.id })}
              leftSection={<Avatar src={account.thumbnail_url} size={22} />}
              bg={ownerId === account.id ? 'blue' : undefined}
            >
              <div>
                <Text size="xs" ff="monospace" fw={500}>{account.handle}</Text>
                <Text size="xs" ff="monospace">{account.name}</Text>
              </div>
            </Menu.Item>
          ))}
        </Menu.Dropdown>
      </Menu>

      <Select
        aria-label={t('Filter.Channel.Label')}
        placeholder={t('Filter.Channel.All')}
        size="md"
        searchable
        clearable
        limit={10}
        nothingFoundMessage={t('Filter.Channel.NotFound')}
        maxDropdownHeight={580}
        // The scroll content is a table by default, so a long name makes the list wider than the dropdown
        scrollAreaProps={{ styles: { content: { display: 'block', minWidth: 0 } } }}
        leftSection={selectedChannel && <Avatar src={selectedChannel.thumbnail_url} size={22} />}
        data={channelOptions}
        value={channelId}
        onChange={changeChannel}
        filter={({ search, limit }) => filterChannels(search, limit)}
        renderOption={({ option }) => {
          const channel = channels.find((item) => item.id === option.value);
          return (
            <Group gap="sm" wrap="nowrap" miw={0}>
              <Avatar src={channel?.thumbnail_url} size={22} />
              <div style={{ minWidth: 0 }}>
                <Text size="xs" fw={500} truncate>{option.label}</Text>
                <Text size="xs" ff="monospace" c="dimmed" truncate>{channel?.handle ?? option.value}</Text>
              </div>
            </Group>
          );
        }}
      />

      <Checkbox
        label={t(getPostLabelKey(isPost))}
        checked={isPost === true}
        indeterminate={isPost === false}
        color={isPost === false ? 'red' : 'blue'}
        icon={({ indeterminate, className }) => (indeterminate ? <IconX className={className} /> : <IconCheck className={className} />)}
        onChange={() => onFilterChange({ ...filter, isPost: getNextIsPost(isPost) })}
      />
    </Stack>
  );
}
