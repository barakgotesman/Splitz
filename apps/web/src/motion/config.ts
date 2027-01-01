/**
 * Tunables of the GSAP motion layer, defined once: every duration (seconds), ease, distance and
 * stagger. The feel is a snappy 1980s arcade: presses 80ms, surfaces 200ms, a few stepped pixel effects.
 * GSAP core has no cubic-bezier ease, so the Stitch curve (0.2, 0, 0, 1) is approximated with `power4.out`.
 */
export const MOTION_CONFIG = {
  /** Media query that switches every animation off. */
  reducedQuery: '(prefers-reduced-motion: reduce)',
  /** Attribute on `<html>` that switches every animation off when it is "off" (a user setting can set it). */
  offAttribute: 'data-motion',
  /** At most this many elements are animated by one call, so a long list cannot flood the ticker. */
  maxTargets: 24,
  ease: {
    /** Surfaces entering (Stitch: cubic-bezier(0.2, 0, 0, 1)). */
    surface: 'power4.out',
    /** Quick feedback that settles. */
    press: 'power2.out',
    /** A small overshoot for pops and dialogs. */
    overshoot: 'back.out(1.7)',
    /** Two-frame pixel steps for idle bobs and glitches. */
    pixel: 'steps(1)',
    linear: 'none',
  },
  /** A screen opening: fade and a slight rise. */
  screen: { duration: 0.2, rise: 12 },
  /** Lists and grids: each item starts a little after the one before, capped so the whole entrance stays short. */
  stagger: { duration: 0.2, rise: 10, each: 0.04, totalMax: 0.24, delay: 0.04 },
  /** Small scale pulses (score bump, new seat, card played, lock-in). */
  pop: { scale: 1.14, up: 0.08, down: 0.18 },
  /** Count-up of numbers. */
  count: { resultDuration: 0.6, resultDelay: 0.25, liveDuration: 0.3 },
  /** Notices and status line text swaps. */
  slide: { duration: 0.2, distance: 24, risePx: 6, textDuration: 0.14 },
  /** Dialogs: the backdrop fades, the panel scales in with a tiny overshoot. */
  dialog: { backdrop: 0.15, panel: 0.18, from: 0.92 },
  /** Idle bob of the blobs: a 3px two-frame hop. */
  bob: { distance: 3, duration: 0.45, spreadDelay: 0.18 },
  /** Modifier reveal. */
  reveal: { overshoot: 1.7, loops: 2, badge: 0.25, rule: { dim: 0.35, risePx: 10, duration: 0.22 } },
  /** Emote bubbles: pop in, then float away during the last part of their life. */
  bubble: { popIn: 0.18, floatOut: 0.3, floatPx: 14 },
  /** Result flavours. */
  result: {
    /** Loss: a decaying shake of the banner (px) and a glitch flicker of its title. */
    shake: { steps: [10, -9, 7, -5, 3, 0], step: 0.05 },
    glitch: { flickers: 5, step: 0.04, jitterPx: 4 },
    /** Draw: one gentle pulse of the banner. */
    pulse: { scale: 1.04, up: 0.2, down: 0.3 },
    /** Win: a burst of pixel confetti. */
    confetti: {
      pieces: 40,
      colors: ['#05ffa1', '#ff2a6d', '#ffc700', '#3b49df'],
      sizePx: [6, 10],
      spreadPx: [60, 260],
      liftPx: [120, 260],
      fallPx: [260, 520],
      rise: 0.42,
      fall: 1.0,
      zIndex: 60,
    },
    /** Seconds after the screen opens before the flavour starts (the banner is in place by then). */
    delay: 0.3,
  },
} as const;
