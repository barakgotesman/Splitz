/** Which main menu to show. */
export type RoomMode = 'room' | 'classic';

/** What is known about the browser and the player's settings. */
export interface RoomCapabilities {
  /** True when the browser can create a WebGL context. */
  readonly webgl: boolean;
  /** True when the renderer was created but threw while starting. */
  readonly rendererFailed: boolean;
  /** True when the player asked the system for less motion. The fly-in is all motion, so they get the classic Home. */
  readonly reducedMotion: boolean;
  /** True in forced-colours (Windows high contrast) or when more contrast is requested: a dark neon scene cannot honour that. */
  readonly forcedColors: boolean;
}

/**
 * Decides between the 3D room and the classic 2D Home. The room needs WebGL and a player who
 * accepts motion and the neon palette; otherwise the classic Home is shown directly (no fly-in),
 * with the same destinations. A slow device keeps the room: it simply builds a lighter one.
 * @param caps - What is known about the browser and the player's settings.
 * @returns 'room' or 'classic'.
 */
export function decideRoomMode(caps: RoomCapabilities): RoomMode {
  if (!caps.webgl || caps.rendererFailed) return 'classic';
  if (caps.reducedMotion || caps.forcedColors) return 'classic';
  return 'room';
}
