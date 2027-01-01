import { useEffect, useState } from 'react';
import type { RoomSnapshot } from '@splitz/shared';
import { GAME_CONFIG } from '../game/config';

/**
 * Decides when the result replaces the board. A match played out keeps its final board in view for a
 * moment (as the local game does); a forfeit, or a screen that opens on a finished match (reload),
 * shows the result at once.
 * @param snapshot - The room.
 * @param delayMs - How long a played-out match keeps its board; defaults to the game's end delay.
 * @returns True once the result should be shown.
 */
export function useResultReveal(snapshot: RoomSnapshot, delayMs: number = GAME_CONFIG.endDelayMs): boolean {
  const finished = snapshot.phase === 'finished';
  const playedOut = snapshot.result?.reason === 'normal';
  const [ready, setReady] = useState(finished);

  useEffect(() => {
    if (!finished || ready) return undefined;
    const timer = setTimeout(() => setReady(true), playedOut ? delayMs : 0);
    return () => clearTimeout(timer);
  }, [finished, playedOut, ready, delayMs]);

  return finished && ready;
}
