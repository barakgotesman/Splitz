/** The two seats in a match. Player 1 always moves first. */
export type Player = 'p1' | 'p2';

/** What a single square holds. Walls are permanent and cannot be occupied. */
export type Cell = 'empty' | 'wall' | Player;

/** A square position; both values are 0-based and the origin is the top-left. */
export interface Coord {
  readonly row: number;
  readonly col: number;
}

/** A move from an owned piece to an empty square at distance 1 (split) or 2 (jump). */
export interface Move {
  readonly from: Coord;
  readonly to: Coord;
}

/** Whether a move copies the piece (split) or relocates it (jump). */
export type MoveKind = 'split' | 'jump';

/** Final result of a finished match. */
export interface Outcome {
  readonly winner: Player | 'draw';
  readonly p1: number;
  readonly p2: number;
}

/** Immutable snapshot of a match. Every engine function returns a new one. */
export interface GameState {
  /** Row-major cells, length BOARD_SIZE * BOARD_SIZE. */
  readonly board: readonly Cell[];
  /** Player to move; meaningless once `outcome` is set. */
  readonly current: Player;
  /** Number of moves made so far. */
  readonly turn: number;
  /** Consecutive moves since the last split. */
  readonly movesSinceSplit: number;
  /** Set when that player had no legal move and was skipped. */
  readonly passedPlayer: Player | null;
  /** Present once the match is over. */
  readonly outcome: Outcome | null;
}

/** Identifier of a built-in board layout. */
export type BoardId = 'open-floor' | 'four-pillars' | 'the-cross' | 'diamond' | 'gates';
