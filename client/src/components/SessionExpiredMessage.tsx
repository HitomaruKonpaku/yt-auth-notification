import { useInterval } from '@mantine/hooks';
import { DateTime } from 'luxon';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

interface Props {
  /** When the server first detected that the session expired */
  expiredAt: number;
}

/** Time between two updates of the relative time, in milliseconds. */
const UPDATE_INTERVAL_MS = 60000;

/**
 * Text of the message for an expired session. The message stays open, so the relative time updates.
 *
 * @param props - `expiredAt` is the time of the detection
 * @returns the text
 */
export default function SessionExpiredMessage({ expiredAt }: Props) {
  const { t } = useTranslation();
  const [, setTick] = useState(0);
  useInterval(() => setTick((tick) => tick + 1), UPDATE_INTERVAL_MS, { autoInvoke: true });

  const detectedAt = DateTime.fromMillis(expiredAt);

  return (
    <>
      {t('Error.SessionExpired.Message')}
      <br />
      {t('Error.SessionExpired.DetectedAt', {
        time: detectedAt.toFormat('yyyy-MM-dd HH:mm:ss'),
        relativeTime: detectedAt.toRelative(),
      })}
    </>
  );
}
