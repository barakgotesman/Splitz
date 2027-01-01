import { lazy } from 'react';

/**
 * Starts loading the Scoreboard screen's code chunk (the 3D menu calls it while the machine boots).
 * @returns A promise of the screen module.
 */
export function loadScoreboardScreen() {
  return import('./ScoreboardScreen');
}

/** The Scoreboard screen as a lazy component, so its code is a separate chunk. */
export const ScoreboardLazy = lazy(() => loadScoreboardScreen().then((module) => ({ default: module.ScoreboardScreen })));
