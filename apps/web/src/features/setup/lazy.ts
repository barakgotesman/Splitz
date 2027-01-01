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
