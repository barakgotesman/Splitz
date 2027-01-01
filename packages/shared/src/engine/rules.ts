import { BOARD_SIZE, NO_SPLIT_LIMIT } from '../config';
import { createBoard } from './boards';
import type { BoardId, Cell, Coord, GameState, Move, MoveKind, Outcome, Player } from './types';

/**
 * Converts a coordinate to a row-major index.
 * @param at - Square position.
 * @returns Index into `GameState.board`.
 */
export function indexOf(at: Coord): number {
  return at.row * BOARD_SIZE + at.col;
}

/**
 * Tells whether a coordinate is on the board.
 * @param at - Square position.
 * @returns True when both row and column are in range.
 */
export function inBounds(at: Coord): boolean {
  return at.row >= 0 && at.row < BOARD_SIZE && at.col >= 0 && at.col < BOARD_SIZE;
}

/**
 * Gets the other seat.
 * @param player - A seat.
 * @returns The opponent.
 */
export function opponentOf(player: Player): Player {
  return player === 'p1' ? 'p2' : 'p1';
}

/**
 * Chebyshev distance between two squares (diagonals count as 1).
 * @param a - First square.
 * @param b - Second square.
 * @returns The larger of the row and column differences.
 */
export function distance(a: Coord, b: Coord): number {
  return Math.max(Math.abs(a.row - b.row), Math.abs(a.col - b.col));
}

/**
 * Classifies a move by distance.
 * @param move - A move.
 * @returns `split` for distance 1, `jump` for distance 2.
 * @throws If the distance is neither 1 nor 2.
 */
export function moveKind(move: Move): MoveKind {
  const d = distance(move.from, move.to);
  if (d === 1) return 'split';
  if (d === 2) return 'jump';
  throw new Error(`Invalid move distance ${d}`);
}

/**
 * Counts a player's pieces.
 * @param board - Row-major cells.
 * @param player - Seat to count.
 * @returns Number of squares owned.
 */
export function countPieces(board: readonly Cell[], player: Player): number {
  return board.filter((cell) => cell === player).length;
}

/**
 * Lists every legal move for a player on a board. Jumps pass over pieces and walls.
 * @param board - Row-major cells.
 * @param player - Seat to move.
 * @returns All moves to empty squares at distance 1 or 2.
 */
export function legalMovesOn(board: readonly Cell[], player: Player): Move[] {
  const moves: Move[] = [];
  for (let index = 0; index < board.length; index++) {
    if (board[index] !== player) continue;
    const from: Coord = { row: Math.floor(index / BOARD_SIZE), col: index % BOARD_SIZE };
    for (let dr = -2; dr <= 2; dr++) {
      for (let dc = -2; dc <= 2; dc++) {
        if (dr === 0 && dc === 0) continue;
        const to: Coord = { row: from.row + dr, col: from.col + dc };
        if (inBounds(to) && board[indexOf(to)] === 'empty') moves.push({ from, to });
      }
    }
  }
  return moves;
}

/**
 * Tells whether a player has at least one legal move.
 * @param board - Row-major cells.
 * @param player - Seat to check.
 * @returns True when a move exists.
 */
export function hasMoveOn(board: readonly Cell[], player: Player): boolean {
  return legalMovesOn(board, player).length > 0;
}

/**
 * Tells whether a move is legal for a player on a board.
 * @param board - Row-major cells.
 * @param player - Seat making the move.
 * @param move - Move to check.
 * @returns True when the origin is the player's, the target is empty and the distance is 1 or 2.
 */
export function isLegalMoveOn(board: readonly Cell[], player: Player, move: Move): boolean {
  return (
    inBounds(move.from) &&
    inBounds(move.to) &&
    board[indexOf(move.from)] === player &&
    board[indexOf(move.to)] === 'empty' &&
    [1, 2].includes(distance(move.from, move.to))
  );
}

/**
 * Checks the end conditions that do not depend on who can move: no empty square,
 * a player with no pieces, or the no-split limit reached.
 * @param board - Row-major cells.
 * @param movesSinceSplit - Consecutive turns (or rounds) without a split.
 * @returns True when the match must end.
 */
export function matchEnded(board: readonly Cell[], movesSinceSplit: number): boolean {
  return (
    !board.includes('empty') ||
    countPieces(board, 'p1') === 0 ||
    countPieces(board, 'p2') === 0 ||
    movesSinceSplit >= NO_SPLIT_LIMIT
  );
}

/**
 * Flips every enemy piece adjacent (8 directions) to a destination.
 * Exported separately so modifiers can convert from a snapshot.
 * @param board - Row-major cells; not mutated.
 * @param at - Destination square.
 * @param owner - Player who just moved there.
 * @param protect - Board indexes that cannot be converted (for example a shielded piece).
 * @returns A new board with neighbours converted.
 */
export function convertNeighbors(
  board: readonly Cell[],
  at: Coord,
  owner: Player,
  protect?: ReadonlySet<number>,
): Cell[] {
  const next = [...board];
  const enemy = opponentOf(owner);
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      const n: Coord = { row: at.row + dr, col: at.col + dc };
      if ((dr !== 0 || dc !== 0) && inBounds(n) && next[indexOf(n)] === enemy && !protect?.has(indexOf(n))) {
        next[indexOf(n)] = owner;
      }
    }
  }
  return next;
}

/**
 * Scores a board.
 * @param board - Row-major cells.
 * @returns Piece counts and the winner (most pieces; equal is a draw).
 */
export function scoreBoard(board: readonly Cell[]): Outcome {
  const p1 = countPieces(board, 'p1');
  const p2 = countPieces(board, 'p2');
  return { winner: p1 === p2 ? 'draw' : p1 > p2 ? 'p1' : 'p2', p1, p2 };
}

/**
 * Creates the starting state of a match.
 * @param boardId - Layout to play on.
 * @returns State with player 1 to move.
 */
export function createInitialState(boardId: BoardId): GameState {
  return {
    board: createBoard(boardId),
    current: 'p1',
    turn: 0,
    movesSinceSplit: 0,
    passedPlayer: null,
    outcome: null,
  };
}

/**
 * Lists the current player's legal moves.
 * @param state - Match state.
 * @returns Legal moves, or none once the match is over.
 */
export function getLegalMoves(state: GameState): Move[] {
  return state.outcome ? [] : legalMovesOn(state.board, state.current);
}

/**
 * Decides who moves next, or ends the match, after a board change.
 * The match ends when no empty square remains, a player has no pieces, neither
 * player can move, or the no-split limit is reached. A player with no move is skipped.
 * @param board - Board after the move.
 * @param mover - Player who just moved.
 * @param turn - Moves made so far.
 * @param movesSinceSplit - Consecutive moves without a split.
 * @returns The next state.
 */
export function resolveTurn(
  board: readonly Cell[],
  mover: Player,
  turn: number,
  movesSinceSplit: number,
): GameState {
  const next = opponentOf(mover);
  const over = matchEnded(board, movesSinceSplit);
  const base = { board, turn, movesSinceSplit };
  if (over) return { ...base, current: next, passedPlayer: null, outcome: scoreBoard(board) };
  if (hasMoveOn(board, next)) return { ...base, current: next, passedPlayer: null, outcome: null };
  // The opponent is stuck: they pass and the mover goes again, unless the mover is stuck too.
  if (hasMoveOn(board, mover)) return { ...base, current: mover, passedPlayer: next, outcome: null };
  return { ...base, current: next, passedPlayer: null, outcome: scoreBoard(board) };
}

/**
 * Applies a move to the board only: places the piece, vacates the origin on a jump and
 * converts neighbours. Turn order and match end are not handled, so modifiers can change
 * the board before {@link resolveTurn} runs.
 * @param state - Match state; not mutated.
 * @param move - Move to play.
 * @param protect - Board indexes that cannot be converted by this move.
 * @returns The new board and the kind of move played.
 * @throws If the match is over or the move is not legal.
 */
export function boardAfterMove(
  state: GameState,
  move: Move,
  protect?: ReadonlySet<number>,
): { board: Cell[]; kind: MoveKind } {
  if (state.outcome) throw new Error('Match is over');
  if (!isLegalMoveOn(state.board, state.current, move)) throw new Error('Illegal move');
  const kind = moveKind(move);
  const placed = [...state.board];
  placed[indexOf(move.to)] = state.current;
  if (kind === 'jump') placed[indexOf(move.from)] = 'empty';
  return { board: convertNeighbors(placed, move.to, state.current, protect), kind };
}

/**
 * Plays a move for the current player.
 * @param state - Match state; not mutated.
 * @param move - Move to play.
 * @returns The new state, with passes and match end already resolved.
 * @throws If the match is over or the move is not legal.
 */
export function applyMove(state: GameState, move: Move): GameState {
  const { board, kind } = boardAfterMove(state, move);
  return resolveTurn(board, state.current, state.turn + 1, kind === 'split' ? 0 : state.movesSinceSplit + 1);
}
