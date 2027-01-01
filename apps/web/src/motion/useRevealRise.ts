import { useRef } from 'react';
import type { RefObject } from 'react';
import { MOTION_CONFIG } from './config';
import { CLEAR_ENTRANCE, freezeTransitions, gsap, useGSAP, whenMotion } from './gsap';

/**
 * A card that waits while something spins and then rises into place: dimmed (never hidden) while
 * `locked` is false, and when it turns true the card brightens and rises a few pixels. When the
 * card is locked from the start nothing runs. Inline styles are cleared at the end and on revert.
 * @param ref - The card element.
 * @param locked - True once the thing it waits for has come to rest.
 * @returns Nothing.
 */
export function useRevealRise(ref: RefObject<HTMLElement | null>, locked: boolean): void {
  const waited = useRef(false);
  useGSAP(
    () => {
      const node = ref.current;
      if (!node) return undefined;
      return whenMotion(() => {
        const { rule } = MOTION_CONFIG.reveal;
        if (!locked) {
          waited.current = true;
          gsap.set(node, { opacity: rule.dim });
          return;
        }
        if (!waited.current) return;
        freezeTransitions(node);
        gsap.fromTo(
          node,
          { opacity: rule.dim, y: rule.risePx },
          { opacity: 1, y: 0, duration: rule.duration, ease: MOTION_CONFIG.ease.surface, clearProps: CLEAR_ENTRANCE },
        );
      });
    },
    { dependencies: [locked], revertOnUpdate: true },
  );
}
