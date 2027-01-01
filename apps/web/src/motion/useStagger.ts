import type { RefObject } from 'react';
import { MOTION_CONFIG } from './config';
import { CLEAR_ENTRANCE, freezeTransitions, gsap, pickTargets, useGSAP, whenMotion } from './gsap';

/** Selector of the items a screen asks to be staggered (`data-stagger` on the element). */
export const STAGGER_SELECTOR = '[data-stagger]';

/**
 * Computes the gap between items so that the whole entrance never lasts longer than the cap.
 * @param count - Number of items.
 * @returns Seconds between two consecutive items.
 */
export function staggerEach(count: number): number {
  if (count <= 1) return 0;
  return Math.min(MOTION_CONFIG.stagger.each, MOTION_CONFIG.stagger.totalMax / (count - 1));
}

/**
 * Staggers the entrance of the matching items of a screen: each fades in and rises a little, one
 * after the other. It runs once, when the screen mounts; content is never left hidden, because the
 * tween clears its inline styles when it ends or is reverted.
 * @param ref - The element that contains the items.
 * @param selector - CSS selector of the items; defaults to `[data-stagger]`.
 * @returns Nothing.
 */
export function useStagger(ref: RefObject<HTMLElement | null>, selector: string = STAGGER_SELECTOR): void {
  useGSAP(
    () => {
      const root = ref.current;
      if (!root) return undefined;
      return whenMotion(() => {
        const items = pickTargets(root, selector);
        if (items.length === 0) return;
        freezeTransitions(items);
        gsap.from(items, {
          opacity: 0,
          y: MOTION_CONFIG.stagger.rise,
          duration: MOTION_CONFIG.stagger.duration,
          delay: MOTION_CONFIG.stagger.delay,
          ease: MOTION_CONFIG.ease.surface,
          stagger: staggerEach(items.length),
          clearProps: CLEAR_ENTRANCE,
        });
      });
    },
    { scope: ref },
  );
}
