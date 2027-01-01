import { useRef, useState } from 'react';
import { MOTION_CONFIG } from './config';
import { motionEnabled } from './enabled';
import { gsap, useGSAP, whenMotion } from './gsap';

/** Options of `useCountUp`. */
export interface CountUpOptions {
  /** Count from zero on the first render (the Result screen); otherwise the first value shows at once. */
  readonly fromZero?: boolean;
  /** Seconds the count takes. */
  readonly duration?: number;
  /** Seconds to wait before the count starts. */
  readonly delay?: number;
}

/**
 * A number that counts to its target, up or down by whole steps. The hook returns what to show now;
 * it always ends on exactly `value`, and returns `value` directly when motion is off. Counters are not
 * live regions: callers give the final number in an aria-label while it counts.
 * @param value - The target.
 * @param options - Whether to start from zero, how long it takes and the delay.
 * @returns The number to display this frame.
 */
export function useCountUp(value: number, options: CountUpOptions = {}): number {
  const { fromZero = false, duration = MOTION_CONFIG.count.liveDuration, delay = 0 } = options;
  const [shown, setShown] = useState(value);
  const shownRef = useRef(value);
  const started = useRef(false);

  useGSAP(
    () => {
      const first = !started.current;
      started.current = true;
      /**
       * Moves the displayed number, rendering only when the whole number changes.
       * @param next - The number to show.
       * @returns Nothing.
       */
      const show = (next: number): void => {
        if (next === shownRef.current) return;
        shownRef.current = next;
        setShown(next);
      };
      const begin = first && fromZero ? 0 : shownRef.current;
      return whenMotion(() => {
        if (begin === value) return;
        show(begin);
        const proxy = { n: begin };
        gsap.to(proxy, {
          n: value,
          duration,
          delay,
          ease: MOTION_CONFIG.ease.press,
          onUpdate: () => show(Math.round(proxy.n)),
          onComplete: () => show(value),
        });
      });
    },
    { dependencies: [value], revertOnUpdate: true },
  );

  return motionEnabled() ? shown : value;
}
