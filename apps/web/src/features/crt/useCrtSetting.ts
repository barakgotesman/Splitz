import { useCallback, useSyncExternalStore } from 'react';
import { getCrtOn, setCrtOn, subscribeCrt } from './crtStore';

/**
 * Reads and writes the remembered CRT effect on/off preference, shared by every caller.
 * @returns The current value and a toggle that persists the change.
 */
export function useCrtSetting(): { crtOn: boolean; toggleCrt: () => void } {
  const crtOn = useSyncExternalStore(subscribeCrt, getCrtOn, () => true);
  const toggleCrt = useCallback(() => {
    setCrtOn(!getCrtOn());
  }, []);
  return { crtOn, toggleCrt };
}
