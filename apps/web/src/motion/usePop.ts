import { useRef } from 'react';
import type { RefObject } from 'react';
import { MOTION_CONFIG } from './config';
import { freezeTransitions, gsap, useGSAP, whenMotion } from './gsap';

/** Options of `usePop`. */
export interface PopOptions<T> {
  /** Peak scale; defaults to the config value. */
  readonly scale?: number;
  /** Decides whether a change of the trigger pops; by default every change does. */
  readonly when?: (trigger: T) => boolean;
}

/**
 * A short scale pulse of an element each time `trigger` changes (never on the first render):
 * the score bump, the new seat, the card played, the lock-in. Only `transform` moves, and it is cleared
 * at the end; a change in the middle of a pulse restarts it.
 * @param ref - The element to pulse.
 * @param trigger - Any value; a change starts a pulse.
 * @param options - Peak scale and a filter on the trigger.
 * @returns Nothing.
 */
export function usePop<T>(ref: RefObject<HTMLElement | null>, trigger: T, options: PopOptions<T> = {}): void {
  const { scale = MOTION_CONFIG.pop.scale, when } = options;
  // The value the last effect saw. Comparing with it (not a first-run flag) keeps StrictMode's second
  // mount from counting as a change.
  const seen = useRef<{ value: T } | null>(null);
  useGSAP(
    () => {
      const node = ref.current;
      const previous = seen.current;
      seen.current = { value: trigger };
      if (!node || !previous || Object.is(previous.value, trigger)) return undefined;
      if (when && !when(trigger)) return undefined;
      return whenMotion(() => {
        freezeTransitions(node);
        gsap
          .timeline({ defaults: { overwrite: 'auto' } })
          .fromTo(node, { scale: 1 }, { scale, duration: MOTION_CONFIG.pop.up, ease: MOTION_CONFIG.ease.press })
          .to(node, { scale: 1, duration: MOTION_CONFIG.pop.down, ease: MOTION_CONFIG.ease.overshoot, clearProps: 'transform,transition' });
      });
    },
    { dependencies: [trigger], revertOnUpdate: true },
  );
}
