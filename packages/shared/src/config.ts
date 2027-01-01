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

/** Online room tunables, shared by client and server. */
export const ROOM_CONFIG = {
  /** Length of a room code. */
  codeLength: 5,
  /** Room code alphabet: no lookalikes (0/O, 1/I). */
  codeAlphabet: 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789',
  /** How long a disconnected player keeps their seat. */
  reconnectGraceMs: 60_000,
  /** A room with no activity for this long is removed. */
  idleExpiryMs: 30 * 60_000,
  /** Minimum time between two emotes from one player. */
  emoteCooldownMs: 2_000,
  /** Allowed player name length, in characters. */
  nameMinLength: 1,
  nameMaxLength: 12,
} as const;

/** The fixed set of emotes (no free text). The UI maps each id to a locale key. */
export const EMOTE_IDS = ['gg', 'wow', 'oops', 'nice', 'hurry', 'hello'] as const;

/** One of the fixed emotes. */
export type EmoteId = (typeof EMOTE_IDS)[number];


/** The playable characters (blobs), in default-assignment order. The single source for web and server. */
export const BLOB_IDS = ['goop', 'poppy', 'zap', 'plum'] as const;

/** One of the playable characters. */
export type BlobId = (typeof BLOB_IDS)[number];
