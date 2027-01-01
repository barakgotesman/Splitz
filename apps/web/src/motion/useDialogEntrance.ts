import type { RefObject } from 'react';
import { MOTION_CONFIG } from './config';
import { CLEAR_ENTRANCE, gsap, useGSAP, whenMotion } from './gsap';

/**
 * A dialog opening: the backdrop fades in (a plain opacity fade, no blur) and the panel scales in
 * with a small overshoot. Focus and keyboard handling stay as they were; only transform and opacity move.
 * @param backdrop - The full-screen backdrop element.
 * @param panel - The dialog panel inside it.
 * @param fadeBackdrop - False to keep the backdrop opaque from the first frame (the pass-the-device cover must never reveal the board behind it).
 * @returns Nothing.
 */
export function useDialogEntrance(backdrop: RefObject<HTMLElement | null>, panel: RefObject<HTMLElement | null>, fadeBackdrop = true): void {
  useGSAP(
    () => {
      const back = backdrop.current;
      const box = panel.current;
      if (!back || !box) return undefined;
      return whenMotion(() => {
        if (fadeBackdrop) gsap.from(back, { opacity: 0, duration: MOTION_CONFIG.dialog.backdrop, ease: MOTION_CONFIG.ease.press, clearProps: 'opacity' });
        gsap.from(box, {
          opacity: 0,
          scale: MOTION_CONFIG.dialog.from,
          duration: MOTION_CONFIG.dialog.panel,
          ease: MOTION_CONFIG.ease.overshoot,
          clearProps: CLEAR_ENTRANCE,
        });
      });
    },
    { scope: backdrop },
  );
}
