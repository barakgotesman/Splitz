/** Side length of the square board. */
export const BOARD_SIZE = 7;

/** Consecutive turns without a split after which the match ends. */
export const NO_SPLIT_LIMIT = 100;

/** AI difficulty tunables. */
export const AI_CONFIG = {
  /** Easy: chance of playing a uniformly random move instead of the greedy one. */
  easyRandomChance: 0.3,
  /** Medium: fixed alpha-beta search depth. */
  mediumDepth: 2,
  /** Hard: deepest iteration of iterative deepening. */
  hardMaxDepth: 4,
  /** Hard: time budget in milliseconds. */
  hardBudgetMs: 1000,
  /** Score magnitude for a won or lost match; above any piece difference. */
  winScore: 1000,
} as const;

/** Shifting Floor tunables. */
export const FLOOR_CONFIG = {
  /** A wall closes and one opens every this many moves. */
  interval: 6,
  /** Squares are marked this many moves before they change (one move by each player). */
  warningMoves: 2,
} as const;

/** Power Cards tunables (AI heuristics). */
export const POWER_CONFIG = {
  /** Easy: chance per turn of playing a random available card. */
  easyPlayChance: 0.15,
  /** Block the opponent's best square when that move would convert at least this many pieces. */
  blockMinGain: 3,
  /** Shield a piece that this many or more opponent moves could convert. */
  shieldMinExposure: 5,
  /** Play Double when an extra split would convert at least this many pieces. */
  doubleMinGain: 2,
  /** Or play Double once this few empty squares remain (endgame). */
  doubleEndgameEmpties: 12,
} as const;

