import { ROOM_CONFIG } from './config';
import type { ScreenTarget } from './types';

/**
 * The hero CRT as a flat rectangle in world space. It is derived from the same numbers the
 * renderer uses to place the screen mesh, so the camera flight and the model always agree.
 * @returns The screen rectangle.
 */
export function heroScreenTarget(): ScreenTarget {
  const { width, height, center, tiltUp } = ROOM_CONFIG.heroScreen;
  const [hx, hy, hz] = ROOM_CONFIG.heroPosition;
  // The screen tilts back: its normal leans upwards and its top edge leans away from the viewer.
  return {
    center: [center[0] + hx, center[1] + hy, center[2] + hz],
    normal: [0, Math.sin(tiltUp), Math.cos(tiltUp)],
    up: [0, Math.cos(tiltUp), -Math.sin(tiltUp)],
    width,
    height,
  };
}

/**
 * World position of the n-th slot of a wall row.
 * @param side - -1 for the left wall, 1 for the right.
 * @param slot - Slot number counted from the doorway end.
 * @returns The x and z of the cabinet's centre.
 */
export function rowSlot(side: number, slot: number): readonly [number, number] {
  const { x, firstZ, spacing } = ROOM_CONFIG.rows;
  return [side * x, firstZ - slot * spacing];
}
