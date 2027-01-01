import { createBoard } from '../boards';
import {
  hasMoveOn,
  indexOf,
  inBounds,
  isLegalMoveOn,
  legalMovesOn,
  matchEnded,
  moveKind,
  opponentOf,
  scoreBoard,
} from '../rules';
import type { BoardId, Cell, Coord, Move, Outcome, Player } from '../types';

/** A player's hidden choice for the round: a move, or `none` when they have no legal move. */
export type Submission = Move | 'none';

/** What happened in the last round, for the UI to animate after the reveal. */
export interface RoundResult {
  /** The moves both players chose (null when a player submitted nothing). */
  readonly moves: Readonly<Record<Player, Move | null>>;
  /** The square that became a wall because both players chose it, if any. */
  readonly collision: Coord | null;
}

/** Match state for Secret Moves: both players choose from the same position, then reveal. */
export interface SecretMovesState {
  /** Row-major cells, as both players see them at the start of the round. */
  readonly board: readonly Cell[];
  /** Rounds resolved so far. */
  readonly round: number;
  /** Consecutive rounds without a split; the 100-turn limit counts rounds here. */
  readonly movesSinceSplit: number;
  /** Hidden choices. `null` = not chosen yet. Never send the opponent's entry to a client. */
  readonly pending: Readonly<Record<Player, Submission | null>>;
  /** Present once the match is over. */
  readonly outcome: Outcome | null;
  /** The previous round, or null before the first one resolves. */
  readonly lastRound: RoundResult | null;
}

/**
 * Begins a round: a player with no legal move submits nothing automatically, and the
 * match ends if no one can move or a base end condition holds.
 * @param board - Board at the start of the round.
 * @param round - Rounds resolved so far.
 * @param movesSinceSplit - Consecutive rounds without a split.
 * @param lastRound - Result of the round that just resolved.
 * @returns The state awaiting submissions, or a finished state.
 */
function startRound(
  board: readonly Cell[],
  round: number,
  movesSinceSplit: number,
  lastRound: RoundResult | null,
): SecretMovesState {
  const can1 = hasMoveOn(board, 'p1');
  const can2 = hasMoveOn(board, 'p2');
  const over = matchEnded(board, movesSinceSplit) || (!can1 && !can2);
  return {
    board,
    round,
    movesSinceSplit,
    pending: { p1: can1 ? null : 'none', p2: can2 ? null : 'none' },
    outcome: over ? scoreBoard(board) : null,
    lastRound,
  };
}

/**
 * Creates the starting state of a Secret Moves match.
 * @param boardId - Layout to play on.
 * @returns State awaiting both players' first choice.
 */
export function createSecretMovesState(boardId: BoardId): SecretMovesState {
  return startRound(createBoard(boardId), 0, 0, null);
}

/**
 * Resolves one round from both choices on a board.
 * Same destination: neither move happens and that square becomes a wall. Otherwise both
 * pieces are placed first, then enemies are converted from that snapshot; the two new
 * pieces cannot convert each other.
 * @param board - Board both players chose from.
 * @param moves - The two choices (null = nothing submitted).
 * @returns The new board, the collision square if any, and whether any split happened.
 */
export function resolveMoves(
  board: readonly Cell[],
  moves: Readonly<Record<Player, Move | null>>,
): { board: Cell[]; collision: Coord | null; split: boolean } {
  const next = [...board];
  const { p1, p2 } = moves;
  if (p1 && p2 && indexOf(p1.to) === indexOf(p2.to)) {
    next[indexOf(p1.to)] = 'wall';
    return { board: next, collision: p1.to, split: false };
  }
  const chosen: Array<[Player, Move]> = [];
  if (p1) chosen.push(['p1', p1]);
  if (p2) chosen.push(['p2', p2]);
  for (const [, move] of chosen) if (moveKind(move) === 'jump') next[indexOf(move.from)] = 'empty';
  for (const [owner, move] of chosen) next[indexOf(move.to)] = owner;

  const placed = new Set(chosen.map(([, move]) => indexOf(move.to)));
  const snapshot = [...next];
  for (const [owner, move] of chosen) {
    const enemy = opponentOf(owner);
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        const n: Coord = { row: move.to.row + dr, col: move.to.col + dc };
        if ((dr !== 0 || dc !== 0) && inBounds(n) && snapshot[indexOf(n)] === enemy && !placed.has(indexOf(n))) {
          next[indexOf(n)] = owner;
        }
      }
    }
  }
  return { board: next, collision: null, split: chosen.some(([, move]) => moveKind(move) === 'split') };
}

/**
 * Records one player's hidden choice; when both have chosen, the round resolves.
 * @param state - Current state; not mutated.
 * @param player - Who is choosing.
 * @param submission - A legal move, or `none` (only allowed with no legal move).
 * @returns The updated state: still waiting, or the next round, or finished.
 * @throws If the match is over, the player already chose, or the choice is illegal.
 */
export function submitMove(state: SecretMovesState, player: Player, submission: Submission): SecretMovesState {
  if (state.outcome) throw new Error('Match is over');
  if (state.pending[player] !== null) throw new Error('Already submitted');
  if (submission === 'none') {
    if (hasMoveOn(state.board, player)) throw new Error('A legal move exists');
  } else if (!isLegalMoveOn(state.board, player, submission)) {
    throw new Error('Illegal move');
  }
  const pending = { ...state.pending, [player]: submission };
  if (pending.p1 === null || pending.p2 === null) return { ...state, pending };

  const moves = {
    p1: pending.p1 === 'none' ? null : pending.p1,
    p2: pending.p2 === 'none' ? null : pending.p2,
  };
  const result = resolveMoves(state.board, moves);
  return startRound(result.board, state.round + 1, result.split ? 0 : state.movesSinceSplit + 1, {
    moves,
    collision: result.collision,
  });
}

/**
 * Lists a player's legal choices this round.
 * @param state - Current state.
 * @param player - Seat to list for.
 * @returns Legal moves; empty when the player has already chosen or the match is over.
 */
export function getSecretLegalMoves(state: SecretMovesState, player: Player): Move[] {
  return state.outcome || state.pending[player] !== null ? [] : legalMovesOn(state.board, player);
}

/**
 * Which players have chosen, safe to show to everyone (it never reveals the moves).
 * @param state - Current state.
 * @returns The seats that have submitted.
 */
export function submittedPlayers(state: SecretMovesState): Player[] {
  return (['p1', 'p2'] as const).filter((p) => state.pending[p] !== null);
}
