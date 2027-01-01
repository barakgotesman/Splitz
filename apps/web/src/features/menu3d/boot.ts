import { MENU3D_CONFIG } from './config';

/** What the CRT should show during the boot. */
export type BootStage = 'insertCoin' | 'loading' | 'ready';

/** The state of the boot at one moment. */
export interface BootStatus {
  readonly stage: BootStage;
  /** Loading bar fill, 0 to 1. */
  readonly progress: number;
  /** True once the bar is full and the minimum time has passed. */
  readonly done: boolean;
}

/**
 * Works out what the boot screen shows. The bar never runs ahead of the real loading, and never
 * ahead of the minimum boot time either, so a fast connection still gets a proper boot. With
 * `fast` (skip intro or reduced motion) the INSERT COIN beat and the minimum time are waived.
 * @param elapsedMs - Time since the boot started.
 * @param loaded - Real loading progress, 0 to 1 (chunk and sounds).
 * @param fast - True to waive the minimum time and the INSERT COIN beat.
 * @returns The stage, the bar fill and whether the boot is finished.
 */
export function bootStatus(elapsedMs: number, loaded: number, fast: boolean): BootStatus {
  const minMs = fast ? 0 : MENU3D_CONFIG.minBootMs;
  const coinMs = fast ? 0 : MENU3D_CONFIG.insertCoinMs;
  const realLoaded = Math.min(1, Math.max(0, loaded));
  const byTime = minMs === 0 ? 1 : Math.min(1, Math.max(0, (elapsedMs - coinMs) / Math.max(1, minMs - coinMs)));
  const progress = Math.min(realLoaded, byTime);
  const done = realLoaded >= 1 && elapsedMs >= minMs;
  if (done) return { stage: 'ready', progress: 1, done: true };
  if (elapsedMs < coinMs) return { stage: 'insertCoin', progress: 0, done: false };
  return { stage: 'loading', progress, done: false };
}
