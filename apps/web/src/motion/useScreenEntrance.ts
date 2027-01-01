import type { RefObject } from 'react';
import { MOTION_CONFIG } from './config';
import { CLEAR_ENTRANCE, freezeTransitions, gsap, useGSAP, whenMotion } from './gsap';

/**
 * A screen opening: its root fades in and rises a few pixels in about 200ms. The screen is usable at
 * once (no pointer-events change) and nothing is left on the element afterwards: the inline styles
 * are cleared when the tween ends or is reverted (unmount, StrictMode, reduced motion).
 * @param ref - The screen's root element.
 * @returns Nothing.
 */
export function useScreenEntrance(ref: RefObject<HTMLElement | null>): void {
  useGSAP(
    () => {
      const node = ref.current;
      if (!node) return undefined;
      return whenMotion(() => {
        freezeTransitions(node);
        gsap.from(node, {
          opacity: 0,
          y: MOTION_CONFIG.screen.rise,
          duration: MOTION_CONFIG.screen.duration,
          ease: MOTION_CONFIG.ease.surface,
          clearProps: CLEAR_ENTRANCE,
        });
      });
    },
    { scope: ref },
  );
}
