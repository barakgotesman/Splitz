import { loadSettings } from '../../storage';
import { MENU3D_CONFIG } from './config';

let ambience: HTMLAudioElement | null = null;

/**
 * Plays a one-shot sound, if sound is on. Call it only from a user gesture so the browser allows it.
 * There is no shared audio service yet, so this tiny helper stands in for it and honours the same
 * remembered on/off setting.
 * @param id - The sound id, for example "coin".
 * @returns Nothing.
 */
export function playSound(id: string): void {
  if (!loadSettings().soundOn || typeof Audio === 'undefined') return;
  try {
    const audio = new Audio(`/sounds/${id}.wav`);
    audio.volume = MENU3D_CONFIG.sfxVolume;
    void audio.play().catch(() => undefined);
  } catch {
    // Audio is a nicety; never let it break the menu.
  }
}

/**
 * Starts the looping room hum, if sound is on. Call it from a user gesture.
 * @returns Nothing.
 */
export function startAmbience(): void {
  if (!loadSettings().soundOn || typeof Audio === 'undefined' || ambience) return;
  try {
    ambience = new Audio('/sounds/room_ambience.wav');
    ambience.loop = true;
    ambience.volume = MENU3D_CONFIG.ambienceVolume;
    void ambience.play().catch(() => undefined);
  } catch {
    ambience = null;
  }
}

/**
 * Stops the room hum.
 * @returns Nothing.
 */
export function stopAmbience(): void {
  if (!ambience) return;
  ambience.pause();
  ambience = null;
}
