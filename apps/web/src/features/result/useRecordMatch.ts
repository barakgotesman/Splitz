import { useEffect } from 'react';
import type { ResultState } from '../game';
import { recordResult } from './record';

/**
 * Saves the finished match to the scoreboard when the screen shows. The storage ignores a match id
 * it already has, so React StrictMode's double effect, a page refresh and re-renders record once.
 * @param state - The result state, or null while there is nothing to record.
 * @returns Nothing.
 */
export function useRecordMatch(state: ResultState | null): void {
  useEffect(() => {
    if (state) recordResult(state);
  }, [state]);
}
