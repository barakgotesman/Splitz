import { useRef } from 'react';
import type { RefObject } from 'react';
import { MOTION_CONFIG } from './config';
import { gsap, useGSAP, whenMotion } from './gsap';

/** Options of `usePop`. */
export interface PopOptions<T> {
  /** Peak scale; defaults to the config value. */
  readonly scale?: number;
  /** Decides whether a change of the trigger pops; by default every change does. */
  readonly when?: (trigger: T) => boolean;
  /** Pop on the first render too (default false: only on changes). */
  readonly onMount?: boolean;
}

/**
 * A short scale pulse of an element each time `trigger` changes (not on the first render unless asked):
 * the score bump, the new seat, the card played, the lock-in. Only `transform` moves, and it is cleared
 * at the end; a change in the middle of a pulse restarts it.
 * @param ref - The element to pulse.
 * @param trigger - Any value; a change starts a pulse.
 * @param options - Peak scale, a filter on the trigger and whether to pop on mount.
 * @returns Nothing.
 */
export function usePop<T>(ref: RefObject<HTMLElement | null>, trigger: T, options: PopOptions<T> = {}): void {
  const { scale = MOTION_CONFIG.pop.scale, when, onMount = false } = options;
  const first = useRef(true);
  useGSAP(
    () => {
      const node = ref.current;
      const isFirst = first.current;
      first.current = false;
      if (!node || (isFirst && !onMount)) return undefined;
      if (when && !when(trigger)) return undefined;
      return whenMotion(() => {
        gsap
          .timeline({ defaults: { overwrite: 'auto' } })
          .fromTo(node, { scale: 1 }, { scale, duration: MOTION_CONFIG.pop.up, ease: MOTION_CONFIG.ease.press })
          .to(node, { scale: 1, duration: MOTION_CONFIG.pop.down, ease: MOTION_CONFIG.ease.overshoot, clearProps: 'transform' });
      });
    },
    { dependencies: [trigger], revertOnUpdate: true },
  );
}
