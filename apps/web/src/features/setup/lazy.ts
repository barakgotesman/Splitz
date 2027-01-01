import { lazy } from 'react';

/**
 * Starts loading the Setup vs Computer screen's code chunk. Calling it early (for example while
 * the 3D menu boots) means the screen is ready the moment it is needed.
 * @returns A promise of the screen module.
 */
export function loadSetupCpuScreen() {
  return import('./SetupCpuScreen');
}

/** The Setup vs Computer screen as a lazy component, so its code is a separate chunk. */
export const SetupCpuLazy = lazy(() => loadSetupCpuScreen().then((module) => ({ default: module.SetupCpuScreen })));

/**
 * Starts loading the Setup 2 Players screen's code chunk (the 3D menu calls it while the machine boots).
 * @returns A promise of the screen module.
 */
export function loadSetupTwoPlayerScreen() {
  return import('./SetupTwoPlayerScreen');
}

/** The Setup 2 Players screen as a lazy component, so its code is a separate chunk. */
export const SetupTwoPlayerLazy = lazy(() => loadSetupTwoPlayerScreen().then((module) => ({ default: module.SetupTwoPlayerScreen })));
