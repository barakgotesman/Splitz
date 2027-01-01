import { MOTION_CONFIG } from './config';
import { gsap } from './gsap';

/** Options of `createReelTimeline`. */
export interface ReelOptions {
  /** Number of rows in the reel. */
  readonly rows: number;
  /** Row the reel comes to rest on. */
  readonly target: number;
  /** Total spin time in seconds (the reel is locked when it ends). */
  readonly seconds: number;
  /** Called with the lit row each time it changes. */
  readonly onStep: (row: number) => void;
  /** Called once, when the reel has stopped on the target. */
  readonly onDone: () => void;
}

/**
 * Builds the slot-machine spin as one GSAP timeline: a position runs a few loops and slows down with a
 * small overshoot (`back.out`), so the lit row passes the target by a step and settles back on it. The
 * timeline takes exactly `seconds`, like the interval it replaces, and ends on the target row.
 * @param options - Rows, target, duration and the two callbacks.
 * @returns The timeline; kill it to stop the spin.
 */
export function createReelTimeline(options: ReelOptions): gsap.core.Timeline {
  const { rows, target, seconds, onStep, onDone } = options;
  const travel = MOTION_CONFIG.reveal.loops * rows + target;
  const proxy = { pos: 0 };
  let lit = 0;
  const timeline = gsap.timeline({ onComplete: onDone });
  timeline.to(proxy, {
    pos: travel,
    duration: seconds,
    ease: `back.out(${MOTION_CONFIG.reveal.overshoot})`,
    onUpdate: () => {
      const row = ((Math.round(proxy.pos) % rows) + rows) % rows;
      if (row === lit) return;
      lit = row;
      onStep(row);
    },
  });
  return timeline;
}
