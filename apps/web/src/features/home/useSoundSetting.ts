import { useCallback, useSyncExternalStore } from 'react';
import { getSoundOn, setSoundOn, subscribeSound } from '../../services/audio';

/**
 * Reads and writes the remembered sound on/off preference, shared by every caller: the audio
 * player follows the same store, so the toggle mutes music and effects everywhere.
 * @returns The current value and a toggle that persists the change.
 */
export function useSoundSetting(): { soundOn: boolean; toggleSound: () => void } {
  const soundOn = useSyncExternalStore(subscribeSound, getSoundOn, () => true);
  const toggleSound = useCallback(() => {
    setSoundOn(!getSoundOn());
  }, []);
  return { soundOn, toggleSound };
}
