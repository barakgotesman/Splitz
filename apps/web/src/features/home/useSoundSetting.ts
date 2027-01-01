import { useCallback, useState } from 'react';
import { loadSettings, saveSettings } from '../../storage';

/**
 * Reads and writes the remembered sound on/off preference.
 * @returns The current value and a toggle that persists the change.
 */
export function useSoundSetting(): { soundOn: boolean; toggleSound: () => void } {
  const [soundOn, setSoundOn] = useState<boolean>(() => loadSettings().soundOn);
  const toggleSound = useCallback(() => {
    const next = !soundOn;
    setSoundOn(next);
    saveSettings({ ...loadSettings(), soundOn: next });
  }, [soundOn]);
  return { soundOn, toggleSound };
}
