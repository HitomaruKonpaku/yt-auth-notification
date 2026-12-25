import { ActionIcon, Container, Group, MantineProvider, Stack } from '@mantine/core';
import { IconExternalLink, IconHome } from '@tabler/icons-react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { theme } from '../theme';

interface Props {
  /** Content of the header, between the two icons */
  header?: ReactNode;
  /** Link of the YouTube icon. No icon without it */
  youtubeUrl?: string | null;
  children: ReactNode;
}

/** Height of the avatar in the header, so that the header has the same height with and without it. */
const HEADER_HEIGHT = 38;

/**
 * Layout of a page of its own: a header with the home and YouTube icons, then the content.
 *
 * @param props - the header content, the YouTube link and the page content
 * @returns the page
 */
export default function PageLayout({ header, youtubeUrl, children }: Props) {
  const { t } = useTranslation();
  return (
    <MantineProvider defaultColorScheme="dark" theme={theme}>
      <Container maw={800} p="md">
        <Stack gap="md">
          <Group gap="sm" wrap="nowrap" mih={HEADER_HEIGHT}>
            <ActionIcon component="a" href="/" variant="subtle" color="blue" size="lg" title={t('Common.Home')} aria-label={t('Common.Home')}>
              <IconHome size={22} />
            </ActionIcon>
            {header}
            {youtubeUrl && (
              <ActionIcon
                component="a"
                href={youtubeUrl}
                target="_blank"
                rel="noopener noreferrer"
                variant="subtle"
                color="blue"
                size="lg"
                ml="auto"
                title={t('Common.OpenOnYoutube')}
                aria-label={t('Common.OpenOnYoutube')}
              >
                <IconExternalLink size={22} />
              </ActionIcon>
            )}
          </Group>
          {children}
        </Stack>
      </Container>
    </MantineProvider>
  );
}
