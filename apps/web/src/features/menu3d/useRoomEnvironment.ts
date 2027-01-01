import { useEffect, useState } from 'react';
import { detectWebGL } from '../../rendering/room/webgl';
import { fallbackReason, recordFallbackReason, recordRendererFailure } from './diagnostics';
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
  /** Tells the environment that the renderer could not start (with the error), so the classic Home takes over. */
  readonly reportFailure: (error: unknown) => void;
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
  const caps = { webgl, rendererFailed, reducedMotion, forcedColors: forced || moreContrast };
  const mode = decideRoomMode(caps);
  const reason = fallbackReason(caps);
  // Remember why the classic Home is showing (for the ?debug=room panel).
  useEffect(() => {
    if (reason !== 'renderer-failed') recordFallbackReason(reason);
  }, [reason]);
  return {
    mode,
    reducedMotion,
    reportFailure: (error) => {
      recordRendererFailure(error);
      setRendererFailed(true);
    },
  };
}
