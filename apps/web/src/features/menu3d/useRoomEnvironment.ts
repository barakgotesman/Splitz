import { useState } from 'react';
import { detectWebGL } from '../../rendering/room/webgl';
import { decideRoomMode } from './fallback';
import type { RoomMode } from './fallback';
import { usePrefersReducedMotion } from './usePrefersReducedMotion';
import { useMediaQuery } from './useMediaQuery';

/** What the layout needs to know about the browser. */
export interface RoomEnvironment {
  /** Which menu to show. */
  readonly mode: RoomMode;
  /** True when the player asked for less motion. */
  readonly reducedMotion: boolean;
  /** Tells the environment that the renderer could not start, so the classic Home takes over. */
  readonly reportFailure: () => void;
}

/**
 * Reads the browser and the player's settings and decides between the room and the classic Home.
 * The decision itself is the pure function `decideRoomMode`; this hook only gathers its inputs
 * (WebGL, reduced motion, forced colours or more contrast) and keeps them live.
 * @returns The mode and what the room needs to follow it.
 */
export function useRoomEnvironment(): RoomEnvironment {
  const [webgl] = useState(detectWebGL);
  const [rendererFailed, setRendererFailed] = useState(false);
  const reducedMotion = usePrefersReducedMotion();
  const forced = useMediaQuery('(forced-colors: active)');
  const moreContrast = useMediaQuery('(prefers-contrast: more)');
  const mode = decideRoomMode({ webgl, rendererFailed, reducedMotion, forcedColors: forced || moreContrast });
  return { mode, reducedMotion, reportFailure: () => setRendererFailed(true) };
}
