import { gsap } from 'gsap';
import { useGSAP } from '@gsap/react';
import { MOTION_CONFIG } from './config';
import { motionEnabled } from './enabled';

gsap.registerPlugin(useGSAP);
// GSAP's default lag smoothing stays on, so a tab that was in the background does not replay its tweens.
gsap.config({ nullTargetWarn: false });

export { gsap, useGSAP };

/**
 * Runs animation code only when motion is allowed, and only while the reduced-motion query stays
 * off: `gsap.matchMedia` reverts everything the moment the player turns reduced motion on. Call it
 * from inside a `useGSAP` callback and return its result so the cleanup runs on unmount.
 * @param build - Creates the tweens; may return its own cleanup.
 * @returns A cleanup function, or undefined when motion is off.
 */
export function whenMotion(build: () => (() => void) | undefined): (() => void) | undefined {
  if (!motionEnabled()) return undefined;
  if (typeof window.matchMedia !== 'function') {
    const cleanup = build();
    return typeof cleanup === 'function' ? cleanup : undefined;
  }
  const mm = gsap.matchMedia();
  mm.add('(prefers-reduced-motion: no-preference)', () => build());
  return () => mm.revert();
}

/**
 * Picks the elements an effect animates: the matches of a selector under a scope, capped so that one
 * call never starts more than `MOTION_CONFIG.maxTargets` tweens.
 * @param scope - The element to search in.
 * @param selector - CSS selector of the items.
 * @returns The elements to animate.
 */
export function pickTargets(scope: Element, selector: string): HTMLElement[] {
  return gsap.utils.toArray<HTMLElement>(selector, scope).slice(0, MOTION_CONFIG.maxTargets);
}

/**
 * Stops a CSS transition from fighting a GSAP tween on the same element (buttons have a 75ms
 * `transition-transform`); `CLEAR_ENTRANCE` in the tween removes this again.
 * @param targets - Elements about to be tweened.
 * @returns Nothing.
 */
export function freezeTransitions(targets: gsap.TweenTarget): void {
  gsap.set(targets, { transition: 'none' });
}

/** Properties every entrance clears at the end, so no inline style is left on the element. */
export const CLEAR_ENTRANCE = 'opacity,transform,transition';
