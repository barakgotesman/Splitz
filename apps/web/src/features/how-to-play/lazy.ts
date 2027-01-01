import { lazy } from 'react';

/**
 * Starts loading the How to Play screen's code chunk (the 3D menu calls it while the machine boots).
 * @returns A promise of the screen module.
 */
export function loadHowToPlayScreen() {
  return import('./HowToPlayScreen');
}

/** The How to Play screen as a lazy component, so its code is a separate chunk. */
export const HowToPlayLazy = lazy(() => loadHowToPlayScreen().then((module) => ({ default: module.HowToPlayScreen })));
