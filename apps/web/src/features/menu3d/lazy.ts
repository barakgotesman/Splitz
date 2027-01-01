import { lazy } from 'react';

/**
 * Starts loading the 3D room (three.js, the room renderer, the controller). It is a separate code
 * chunk, so the classic Home and the game screens never pay for it.
 * @returns A promise of the stage module.
 */
export function loadRoomStage() {
  return import('./RoomStage');
}

/** The room stage as a lazy component. */
export const RoomStageLazy = lazy(() => loadRoomStage().then((module) => ({ default: module.RoomStage })));
