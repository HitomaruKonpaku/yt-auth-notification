import { readConfig } from '../context/ConfigContext';

/** Sound of a new notification. */
export const NOTIFICATION_SOUND = '/sfx/se_chat_announce.mp3';

/** Sound of an expired session. */
export const SESSION_EXPIRED_SOUND = '/sfx/se_common_ng.mp3';

/**
 * Plays a sound, if the sound setting is on.
 *
 * @param url - path of the sound file
 */
export const playSound = (url: string): void => {
  if (!readConfig().useSound) {
    return;
  }

  const audio = new Audio(url);
  audio.onerror = () => console.error('Audio failed to load or decode');
  audio.play().catch((err) => {
    console.error('Audio playback failed:', err);
  });
};
