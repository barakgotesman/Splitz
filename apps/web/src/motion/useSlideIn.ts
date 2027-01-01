import type { RefObject } from 'react';
import { MOTION_CONFIG } from './config';
import { slideOffset } from './direction';
import type { Side } from './direction';
import { CLEAR_ENTRANCE, freezeTransitions, gsap, useGSAP, whenMotion } from './gsap';

/** Where a slide-in comes from: a side of the reading direction, or a few pixels below. */
export type SlideFrom = Side | 'up';

/**
 * Slides an element in when it mounts. Give it a wrapper around live-region text, never the live
 * region itself: the text is in the DOM at once, so assistive tech reads it while the wrapper moves.
 * `start` and `end` follow the reading direction (mirrored in Hebrew); `up` rises a few pixels.
 * @param ref - The element that slides.
 * @param from - The side it comes from.
 * @returns Nothing.
 */
export function useSlideIn(ref: RefObject<HTMLElement | null>, from: SlideFrom = 'start'): void {
  useGSAP(
    () => {
      const node = ref.current;
      if (!node) return undefined;
      return whenMotion(() => {
        freezeTransitions(node);
        const isUp = from === 'up';
        gsap.from(node, {
          opacity: 0,
          x: isUp ? 0 : slideOffset(from, MOTION_CONFIG.slide.distance),
          y: isUp ? MOTION_CONFIG.slide.risePx : 0,
          duration: isUp ? MOTION_CONFIG.slide.textDuration : MOTION_CONFIG.slide.duration,
          ease: MOTION_CONFIG.ease.surface,
          clearProps: CLEAR_ENTRANCE,
        });
      });
    },
    { scope: ref },
  );
}
