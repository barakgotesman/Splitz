import { lazy } from 'react';

/**
 * Starts loading the Online Arena (join or create room) screen's code chunk. The 3D menu calls it
 * while the machine boots, so the screen is ready the moment the boot finishes.
 * @returns A promise of the screen module.
 */
export function loadJoinScreen() {
  return import('./JoinRoomScreen');
}

/** The Online Arena screen as a lazy component, so its code is a separate chunk. */
export const JoinLazy = lazy(() => loadJoinScreen().then((module) => ({ default: module.JoinRoomScreen })));
