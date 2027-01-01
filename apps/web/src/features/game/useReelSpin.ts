import { useEffect, useState } from 'react';
import { SPECIAL_MODIFIER_IDS } from '@splitz/shared';
import type { ModifierId } from '@splitz/shared';
import { GAME_CONFIG } from './config';

/** What `useReelSpin` returns. */
export interface ReelState {
  /** Index in `SPECIAL_MODIFIER_IDS` of the row that is lit right now. */
  readonly lit: number;
  /** True once the reel has stopped on the chosen modifier. */
  readonly locked: boolean;
}

/**
 * Drives the modifier reel: while spinning, the lit row steps through the modifiers, then it stops
 * on the chosen one. With reduced motion, or when the player picked the modifier themselves, it
 * is locked at once.
 * @param target - The modifier the reel stops on.
 * @param spin - True to spin (the modifier was random).
 * @returns The lit row and whether the reel is locked.
 */
export function useReelSpin(target: ModifierId, spin: boolean): ReelState {
  const targetIndex = SPECIAL_MODIFIER_IDS.indexOf(target);
  const reduced = typeof window !== 'undefined' && (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false);
  const animate = spin && !reduced;
  const [state, setState] = useState<ReelState>({ lit: animate ? 0 : targetIndex, locked: !animate });

  useEffect(() => {
    if (!animate) {
      setState({ lit: targetIndex, locked: true });
      return undefined;
    }
    let step = 0;
    const stepper = setInterval(() => {
      step += 1;
      setState({ lit: step % SPECIAL_MODIFIER_IDS.length, locked: false });
    }, GAME_CONFIG.reelStepMs);
    const stopper = setTimeout(() => {
      clearInterval(stepper);
      setState({ lit: targetIndex, locked: true });
    }, GAME_CONFIG.reelSpinMs);
    return () => {
      clearInterval(stepper);
      clearTimeout(stopper);
    };
  }, [animate, targetIndex]);

  return state;
}
