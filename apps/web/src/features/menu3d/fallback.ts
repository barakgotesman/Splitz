/** Which main menu to show. */
export type RoomMode = 'room' | 'classic';

/** What is known about the browser. */
export interface RoomCapabilities {
  /** True when the browser can create a WebGL context. */
  readonly webgl: boolean;
  /** True when the renderer was created but threw while starting. */
  readonly rendererFailed: boolean;
}

/**
 * Decides between the 3D room and the classic 2D Home. The room needs WebGL; if it is missing,
 * or the renderer failed to start, the classic Home is shown instead, with the same destinations.
 * @param caps - What is known about the browser.
 * @returns 'room' or 'classic'.
 */
export function decideRoomMode(caps: RoomCapabilities): RoomMode {
  return caps.webgl && !caps.rendererFailed ? 'room' : 'classic';
}
