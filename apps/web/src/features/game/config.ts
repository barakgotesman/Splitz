/** Tunables of the Game screen: timers and animation timings, defined once. */
export const GAME_CONFIG = {
  /** Pause before the computer acts, so its move is seen as a separate event, by difficulty. */
  thinkDelayMs: { easy: 500, medium: 650, hard: 750 },
  /** Shorter pause before the computer's follow-up action in the same turn (card, then move, then extra split). */
  followUpDelayMs: 450,
  /** How long a notice (pass, floor shift, card played, reveal) stays on screen. */
  noticeMs: 3500,
  /** Pause between the last move and the move to the Result screen, so the final board can be seen. */
  endDelayMs: 1400,
  /** Modifier reveal: how long the reel spins when the modifier was random. */
  reelSpinMs: 1300,
  /** Modifier reveal: how long each reel row stays lit while spinning. */
  reelStepMs: 110,
} as const;

/** Material Symbols icon of each modifier, as on the Stitch reveal screen. */
export const MODIFIER_ICONS = {
  none: 'sports_esports',
  'secret-moves': 'visibility_off',
  'shifting-floor': 'bolt',
  'power-cards': 'style',
  fog: 'cloud',
} as const;
