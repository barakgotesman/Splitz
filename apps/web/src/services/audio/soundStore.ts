import { loadSettings, saveSettings } from '../../storage';

const listeners = new Set<() => void>();

/**
 * Reads the saved sound on/off preference.
 * @returns True when sound is on.
 */
export function getSoundOn(): boolean {
  return loadSettings().soundOn;
}

/**
 * Saves the sound preference and tells every subscriber (toggles and the audio player).
 * @param next - The new value.
 * @returns Nothing.
 */
export function setSoundOn(next: boolean): void {
  saveSettings({ ...loadSettings(), soundOn: next });
  listeners.forEach((listener) => listener());
}

/**
 * Subscribes to preference changes (shape required by `useSyncExternalStore`).
 * @param listener - Called after every change.
 * @returns A function that removes the subscription.
 */
export function subscribeSound(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
