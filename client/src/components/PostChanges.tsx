import { Accordion, Anchor, Divider, Group, Image, Stack, Text } from '@mantine/core';
import { DateTime } from 'luxon';
import { Fragment } from 'react';
import { useTranslation } from 'react-i18next';
import type { PostEdit, PostHistory, PostTextPart } from '../interfaces/post.interface';
import { getDisplayImageUrl, getOriginalImageUrl } from '../utils/image.util';
import { getPostEdits } from '../utils/post.util';

interface Props {
  history: PostHistory[];
}

function ChangedText({ parts }: { parts: PostTextPart[] }) {
  return (
    <Text size="sm" dir="auto" style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
      {parts.map(({ value, added, removed }, index) => {
        if (added) {
          return <Text key={index} component="ins" inherit c="green" td="none">{value}</Text>;
        }
        if (removed) {
          return <Text key={index} component="del" inherit c="red" td="line-through">{value}</Text>;
        }
        return <span key={index}>{value}</span>;
      })}
    </Text>
  );
}

function ChangedImages({ urls, title, alt, color }: { urls: string[]; title: string; alt: string; color: string }) {
  if (urls.length === 0) {
    return null;
  }
  return (
    <Stack gap={4}>
      <Text size="xs" c={color}>{title}</Text>
      <Group gap="xs">
        {urls.map((url) => (
          <Anchor key={url} href={getOriginalImageUrl(url)} target="_blank" rel="noopener noreferrer">
            <Image
              src={getDisplayImageUrl(url)}
              alt={alt}
              h={120}
              w="auto"
              maw="100%"
              fit="contain"
              radius="sm"
              bd={`2px solid ${color}`}
              referrerPolicy="no-referrer"
            />
          </Anchor>
        ))}
      </Group>
    </Stack>
  );
}

function Edit({ edit }: { edit: PostEdit }) {
  const { t } = useTranslation();
  return (
    <Stack gap="xs">
      <Text size="xs" ff="monospace">{DateTime.fromMillis(edit.seen_at).toFormat('yyyy-MM-dd HH:mm:ss')}</Text>
      {edit.text && <ChangedText parts={edit.text} />}
      <ChangedImages urls={edit.addedImages} title={t('Post.Changes.AddedImages')} alt={t('Post.Changes.AddedImage')} color="green" />
      <ChangedImages urls={edit.removedImages} title={t('Post.Changes.RemovedImages')} alt={t('Post.Changes.RemovedImage')} color="red" />
    </Stack>
  );
}

export default function PostChanges({ history }: Props) {
  const { t } = useTranslation();
  const edits = getPostEdits(history);
  if (edits.length === 0) {
    return null;
  }

  return (
    <Accordion variant="contained">
      <Accordion.Item value="edits">
        <Accordion.Control>
          <Text size="sm">{t('Post.Changes.Edited', { count: edits.length })}</Text>
        </Accordion.Control>
        <Accordion.Panel>
          <Stack gap="md">
            {edits.map((edit, index) => (
              <Fragment key={edit.seen_at}>
                {index > 0 && <Divider />}
                <Edit edit={edit} />
              </Fragment>
            ))}
          </Stack>
        </Accordion.Panel>
      </Accordion.Item>
    </Accordion>
  );
}
