import { loadSettings, saveSettings } from '../../storage';
import { CRT_POWER_ON_EVENT } from './crtConfig';

const listeners = new Set<() => void>();

/**
 * Reads the saved CRT on/off preference.
 * @returns True when the CRT effect is enabled.
 */
export function getCrtOn(): boolean {
  return loadSettings().crtOn;
}

/**
 * Saves the CRT preference and tells every subscriber (overlay and toggles) about it.
 * @param next - The new value.
 * @returns Nothing.
 */
export function setCrtOn(next: boolean): void {
  saveSettings({ ...loadSettings(), crtOn: next });
  listeners.forEach((listener) => listener());
}

/**
 * Subscribes to preference changes (shape required by `useSyncExternalStore`).
 * @param listener - Called after every change.
 * @returns A function that removes the subscription.
 */
export function subscribeCrt(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/**
 * Replays the power-on animation. The 3D arcade-room menu calls this when its cabinet
 * screen hands over to the DOM UI.
 * @returns Nothing.
 */
export function requestCrtPowerOn(): void {
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(CRT_POWER_ON_EVENT));
}
