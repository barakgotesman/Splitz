import type { RefObject } from 'react';
import { MOTION_CONFIG } from './config';
import { gsap, useGSAP, whenMotion } from './gsap';

/**
 * A subtle two-frame hop of a blob (transform only, 3px): it stops while the element is off screen
 * (IntersectionObserver) and never runs under reduced motion. One infinite tween per blob, killed on unmount.
 * @param ref - The element that bobs.
 * @param phase - Seconds to wait before the first hop, so a row of blobs does not move in lockstep.
 * @returns Nothing.
 */
export function useIdleBob(ref: RefObject<HTMLElement | null>, phase = 0): void {
  useGSAP(
    () => {
      const node = ref.current;
      if (!node) return undefined;
      return whenMotion(() => {
        const tween = gsap.to(node, {
          y: -MOTION_CONFIG.bob.distance,
          duration: MOTION_CONFIG.bob.duration,
          delay: phase,
          ease: MOTION_CONFIG.ease.pixel,
          repeat: -1,
          yoyo: true,
        });
        if (typeof IntersectionObserver === 'undefined') return undefined;
        const observer = new IntersectionObserver((entries) => {
          const visible = entries.some((entry) => entry.isIntersecting);
          if (visible) tween.resume();
          else tween.pause();
        });
        observer.observe(node);
        return () => observer.disconnect();
      });
    },
    { scope: ref },
  );
}
