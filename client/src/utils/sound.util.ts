import { SOUND_URLS } from '../constants/sound.constant';
import { readConfig } from '../context/ConfigContext';

/**
 * Plays the sound of an event, if the sound setting is on.
 *
 * @param name - the event
 */
export const playSound = (name: keyof typeof SOUND_URLS): void => {
  if (!readConfig().useSound) {
    return;
  }

  const audio = new Audio(SOUND_URLS[name]);
  audio.onerror = () => console.error('Audio failed to load or decode');
  audio.play().catch((err) => {
    console.error('Audio playback failed:', err);
  });
};
