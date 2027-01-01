import { createContext } from 'react';
import type { MusicDirector } from './musicDirector';
import type { AudioPlayer } from './types';

/** What the provider shares: the player and the music director. */
export interface AudioValue {
  readonly player: AudioPlayer;
  readonly director: MusicDirector;
}

/** A player that does nothing: the default outside a provider, so components and tests work without audio. */
export const SILENT_PLAYER: AudioPlayer = {
  play: () => undefined,
  playCues: () => undefined,
  playMusic: () => undefined,
  duck: () => undefined,
  setMuted: () => undefined,
  isUnlocked: () => false,
  dispose: () => undefined,
};

/** A director that does nothing. */
const SILENT_DIRECTOR: MusicDirector = {
  setRoute: () => undefined,
  pushOverride: () => () => undefined,
  dispose: () => undefined,
};

/** React context of the audio service. */
export const AudioReactContext = createContext<AudioValue>({ player: SILENT_PLAYER, director: SILENT_DIRECTOR });
