import type { MachineId, PickHit } from './types';

/**
 * Chooses which machine a tap landed on from the ray's hits: the nearest hit that belongs to a
 * machine. Hits on the room shell or on glow sprites are ignored, so a glow in front of a
 * cabinet never steals its tap, and a cabinet in front of another wins.
 * @param hits - Intersections of the ray, in any order.
 * @returns The machine id, or null when no machine was hit.
 */
export function pickMachine(hits: readonly PickHit[]): MachineId | null {
  let best: PickHit | null = null;
  for (const hit of hits) {
    if (hit.machine === null) continue;
    if (best === null || hit.distance < best.distance) best = hit;
  }
  return best ? best.machine : null;
}

/**
 * Converts a pointer position to normalized device coordinates (-1 to 1, y up).
 * @param x - Pointer x relative to the canvas left edge, in CSS pixels.
 * @param y - Pointer y relative to the canvas top edge, in CSS pixels.
 * @param width - Canvas width in CSS pixels.
 * @param height - Canvas height in CSS pixels.
 * @returns The NDC pair, or null when the canvas has no size.
 */
export function toNdc(x: number, y: number, width: number, height: number): readonly [number, number] | null {
  if (width <= 0 || height <= 0) return null;
  return [(x / width) * 2 - 1, -((y / height) * 2 - 1)];
}
