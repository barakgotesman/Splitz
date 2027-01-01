import type { RefObject } from 'react';
import { MOTION_CONFIG } from './config';
import { CLEAR_ENTRANCE, freezeTransitions, gsap, useGSAP, whenMotion } from './gsap';

/**
 * A small badge popping into existence when it mounts: it grows from a smaller size with a tiny
 * overshoot (the ACTIVE badge of the Modifier Reveal). Inline styles are cleared at the end.
 * @param ref - The badge element.
 * @returns Nothing.
 */
export function usePopIn(ref: RefObject<HTMLElement | null>): void {
  useGSAP(
    () => {
      const node = ref.current;
      if (!node) return undefined;
      return whenMotion(() => {
        freezeTransitions(node);
        gsap.from(node, {
          scale: 0.4,
          opacity: 0,
          duration: MOTION_CONFIG.reveal.badge,
          ease: MOTION_CONFIG.ease.overshoot,
          clearProps: CLEAR_ENTRANCE,
        });
      });
    },
    { scope: ref },
  );
}
