import { MOTION_CONFIG } from './config';
import { gsap } from './gsap';

/** A running burst: stop it early with `dispose`. */
export interface ConfettiBurst {
  /** Kills the animation and removes every piece. Safe to call twice. */
  readonly dispose: () => void;
}

/**
 * Picks a number between two bounds.
 * @param range - Lower and upper bound.
 * @returns A random number in the range.
 */
function between(range: readonly [number, number]): number {
  return range[0] + Math.random() * (range[1] - range[0]);
}

/**
 * Throws pixel confetti: a pooled set of square DOM pieces in the game's colours, launched from a
 * point, rising and falling with a stepped spin. Pieces live in one decorative overlay (aria-hidden, no
 * pointer events) that is removed when the last piece lands, or when `dispose` is called.
 * @param origin - Where the burst starts, in viewport px.
 * @param origin.x - Horizontal position.
 * @param origin.y - Vertical position.
 * @param host - Where to attach the overlay; defaults to the body.
 * @returns A handle to stop the burst early.
 */
export function burstConfetti(origin: { x: number; y: number }, host: HTMLElement = document.body): ConfettiBurst {
  const cfg = MOTION_CONFIG.result.confetti;
  const overlay = document.createElement('div');
  overlay.setAttribute('aria-hidden', 'true');
  overlay.setAttribute('data-testid', 'confetti');
  overlay.style.cssText = `position:fixed;inset:0;overflow:hidden;pointer-events:none;z-index:${cfg.zIndex}`;
  const pieces: HTMLElement[] = [];
  for (let i = 0; i < cfg.pieces; i += 1) {
    const piece = document.createElement('span');
    const size = Math.round(between(cfg.sizePx));
    const color = cfg.colors[i % cfg.colors.length] ?? cfg.colors[0];
    piece.style.cssText = `position:absolute;left:${origin.x}px;top:${origin.y}px;width:${size}px;height:${size}px;background:${color};border:1px solid #05050a`;
    overlay.append(piece);
    pieces.push(piece);
  }
  host.append(overlay);

  /**
   * Removes the overlay and its pieces.
   * @returns Nothing.
   */
  const remove = (): void => overlay.remove();
  const timeline = gsap.timeline({ onComplete: remove });
  pieces.forEach((piece, index) => {
    const side = index % 2 === 0 ? -1 : 1;
    const dx = side * between(cfg.spreadPx);
    const lift = between(cfg.liftPx);
    const fall = between(cfg.fallPx);
    // Up fast and decelerating, then down accelerating: a hard-edged toss with a 4-step spin.
    timeline.to(piece, { x: dx, y: -lift, duration: cfg.rise, ease: MOTION_CONFIG.ease.press }, 0);
    timeline.to(piece, { x: dx * 1.25, y: fall - lift, opacity: 0, duration: cfg.fall, ease: 'power1.in' }, cfg.rise);
    timeline.to(piece, { rotation: side * 360, duration: cfg.rise + cfg.fall, ease: 'steps(8)' }, 0);
  });

  return {
    dispose: () => {
      timeline.kill();
      remove();
    },
  };
}
