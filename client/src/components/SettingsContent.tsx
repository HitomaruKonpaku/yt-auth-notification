import { Code, Group, Select, Stack, Switch, Text, useMatches } from '@mantine/core';
import { useConfig } from '../context/ConfigContext';

export default function SettingsContent() {
  const {
    limit, setLimit,
    useSound, toggleSound,
    useAbsoluteTime, toggleAbsoluteTime,
    showOwnerProfile, toggleOwnerProfile,
    openOnYoutube, toggleOpenOnYoutube,
  } = useConfig();

  const size = useMatches({ base: 'md', xs: 'sm' });

  return (
    <Stack gap="sm">
      <Group wrap="nowrap" justify="space-between">
        <Text size="sm">Limit</Text>
        <Select
          data={['5', '10', '20', '50']}
          value={String(limit)}
          size={size}
          maw={80}
          allowDeselect={false}
          withAlignedLabels
          onChange={(v) => setLimit(Number(v))}
        />
      </Group>

      <Group wrap="nowrap" justify="space-between">
        <Text size="sm">Sound</Text>
        <Switch
          checked={useSound}
          size={size}
          onChange={toggleSound}
        />
      </Group>

      <Group wrap="nowrap" justify="space-between">
        <Text size="sm">Use absolute time</Text>
        <Switch
          checked={useAbsoluteTime}
          size={size}
          onChange={toggleAbsoluteTime}
        />
      </Group>

      <Group wrap="nowrap" justify="space-between">
        <Text size="sm">Show owner profile</Text>
        <Switch
          checked={showOwnerProfile}
          size={size}
          onChange={toggleOwnerProfile}
        />
      </Group>

      <Group wrap="nowrap" justify="space-between">
        <Text size="sm">Open on YouTube</Text>
        <Switch
          checked={openOnYoutube}
          size={size}
          onChange={toggleOpenOnYoutube}
        />
      </Group>

      <Group wrap="nowrap" justify="space-between">
        <Text size="sm">Version</Text>
        <Code>{window.__VERSION__ || 'dev'}</Code>
      </Group>
    </Stack>
  );
}
