import { MOTION_CONFIG } from './config';

/** A forced decision for tests; null means "decide from the environment". */
let override: boolean | null = null;

/**
 * Forces the motion decision (tests), or clears the force with null.
 * @param value - True or false to force, null to decide from the environment again.
 * @returns Nothing.
 */
export function setMotionOverride(value: boolean | null): void {
  override = value;
}

/**
 * Reads the reduced-motion media query, tolerating environments without `matchMedia`.
 * @returns True when the player asked the system for less motion.
 */
export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  return window.matchMedia(MOTION_CONFIG.reducedQuery).matches;
}

/**
 * The one decision: may animations run? False under `prefers-reduced-motion`, when `<html data-motion="off">`
 * is set (a user setting), with no document, and in unit tests (Vitest sets the mode to "test"), so existing
 * tests never wait for an animation. `setMotionOverride` lets motion tests turn it back on.
 * @returns True when animations may run.
 */
export function motionEnabled(): boolean {
  if (override !== null) return override;
  if (import.meta.env.MODE === 'test') return false;
  if (typeof document === 'undefined') return false;
  if (document.documentElement.getAttribute(MOTION_CONFIG.offAttribute) === 'off') return false;
  return !prefersReducedMotion();
}
