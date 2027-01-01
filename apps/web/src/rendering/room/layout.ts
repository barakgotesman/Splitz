import { ROOM_CONFIG } from './config';
import type { MachineId, ScreenTarget } from './types';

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

/**
 * Where a machine stands: floor position and the rotation about the vertical axis that makes its
 * front (+z in its own space) face the aisle.
 * @param machine - Which machine.
 * @returns The x, z and turn.
 */
export function machinePlacement(machine: MachineId): { readonly x: number; readonly z: number; readonly turn: number } {
  if (machine === 'hero') {
    const [x, , z] = ROOM_CONFIG.heroPosition;
    return { x, z, turn: 0 };
  }
  const slot = ROOM_CONFIG.specials[machine];
  const [x, z] = rowSlot(slot.side, slot.slot);
  return { x, z, turn: -slot.side * (Math.PI / 2) };
}

/**
 * Any machine's screen as a flat rectangle in world space, for the camera flight. It is derived from
 * the same numbers the renderer uses to place the screen mesh, so the flight and the model always agree.
 * @param machine - Which machine.
 * @returns The screen rectangle.
 */
export function machineScreenTarget(machine: MachineId): ScreenTarget {
  const { width, height, center, tiltUp } = ROOM_CONFIG.screens[machine];
  const { x, z, turn } = machinePlacement(machine);
  const cos = Math.cos(turn);
  const sin = Math.sin(turn);
  /**
   * Rotates a vector from the machine's space into the room (rotation about the vertical axis).
   * @param v - Local vector.
   * @returns World vector.
   */
  const rotate = (v: readonly [number, number, number]): readonly [number, number, number] => [v[0] * cos + v[2] * sin, v[1], -v[0] * sin + v[2] * cos];
  const local = rotate(center);
  return {
    center: [x + local[0], center[1], z + local[2]],
    normal: rotate([0, Math.sin(tiltUp), Math.cos(tiltUp)]),
    up: rotate([0, Math.cos(tiltUp), -Math.sin(tiltUp)]),
    width,
    height,
  };
}
