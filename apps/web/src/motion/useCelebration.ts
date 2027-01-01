import type { RefObject } from 'react';
import { burstConfetti } from './confetti';
import type { ConfettiBurst } from './confetti';
import { MOTION_CONFIG } from './config';
import { gsap, useGSAP, whenMotion } from './gsap';

/** How a match ended, for the flavour of the celebration. */
export type CelebrationTone = 'win' | 'lose' | 'draw';

/**
 * The Result banner's flavour, a moment after the screen opens: a pixel-confetti burst for a win, a
 * short shake with a glitch flicker for a loss, one gentle pulse for a draw. The banner moves, never
 * the live title inside it, so screen readers are not disturbed. Everything is killed and the confetti
 * removed when the screen unmounts; under reduced motion nothing runs.
 * @param banner - The banner element (it shakes, flickers or pulses).
 * @param tone - How the match ended.
 * @returns Nothing.
 */
export function useCelebration(banner: RefObject<HTMLElement | null>, tone: CelebrationTone): void {
  useGSAP(
    () => {
      const node = banner.current;
      if (!node) return undefined;
      return whenMotion(() => {
        const cfg = MOTION_CONFIG.result;
        if (tone === 'win') {
          let burst: ConfettiBurst | null = null;
          const call = gsap.delayedCall(cfg.delay, () => {
            const box = node.getBoundingClientRect();
            burst = burstConfetti({ x: box.left + box.width / 2, y: box.top + box.height / 2 });
          });
          return () => {
            call.kill();
            (burst as ConfettiBurst | null)?.dispose();
          };
        }
        if (tone === 'lose') {
          const timeline = gsap.timeline({ delay: cfg.delay, defaults: { overwrite: 'auto' } });
          cfg.shake.steps.forEach((x) => timeline.to(node, { x, duration: cfg.shake.step, ease: MOTION_CONFIG.ease.pixel }));
          for (let i = 0; i < cfg.glitch.flickers; i += 1) {
            timeline.to(node, { opacity: i % 2 === 0 ? 0.35 : 1, duration: cfg.glitch.step, ease: MOTION_CONFIG.ease.pixel }, i * cfg.glitch.step);
          }
          timeline.set(node, { clearProps: 'transform,opacity' });
          return undefined;
        }
        gsap
          .timeline({ delay: cfg.delay })
          .to(node, { scale: cfg.pulse.scale, duration: cfg.pulse.up, ease: MOTION_CONFIG.ease.press })
          .to(node, { scale: 1, duration: cfg.pulse.down, ease: MOTION_CONFIG.ease.overshoot, clearProps: 'transform' });
        return undefined;
      });
    },
    { dependencies: [tone], revertOnUpdate: true },
  );
}
