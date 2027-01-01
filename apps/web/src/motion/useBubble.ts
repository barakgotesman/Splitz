import type { RefObject } from 'react';
import { MOTION_CONFIG } from './config';
import { gsap, useGSAP, whenMotion } from './gsap';

/**
 * An emote bubble's life: it pops in, and during the last part of its time on screen it floats up and
 * fades away, just before the screen removes it. The text is in the DOM from the first frame, so a
 * screen reader hears it at once.
 * @param ref - The bubble element.
 * @param lifetimeMs - How long the screen keeps the bubble.
 * @returns Nothing.
 */
export function useBubble(ref: RefObject<HTMLElement | null>, lifetimeMs: number): void {
  useGSAP(
    () => {
      const node = ref.current;
      if (!node) return undefined;
      return whenMotion(() => {
        const { popIn, floatOut, floatPx } = MOTION_CONFIG.bubble;
        gsap
          .timeline()
          .from(node, { scale: 0.6, y: floatPx / 2, duration: popIn, ease: MOTION_CONFIG.ease.overshoot })
          .to(node, { y: -floatPx, opacity: 0, duration: floatOut, ease: MOTION_CONFIG.ease.press }, Math.max(popIn, lifetimeMs / 1000 - floatOut));
      });
    },
    { scope: ref },
  );
}
