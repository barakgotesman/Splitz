import { BOARD_SIZE, FLOOR_CONFIG } from '../../config';
import type { Rng } from '../rng';
import { pickRandom } from '../rng';
import { boardAfterMove, createInitialState, indexOf, resolveTurn } from '../rules';
import type { BoardId, Cell, Coord, GameState, Move } from '../types';

/** The two squares announced for the next shift. Public to both players. */
export interface FloorMarks {
  /** Empty square that will become a wall, or null when the board has none. */
  readonly collapse: Coord | null;
  /** Wall square that will open, or null when the board has no walls. */
  readonly open: Coord | null;
  /** True once someone occupied the collapse square; it is then spared. */
  readonly spared: boolean;
}

/** Match state for Shifting Floor: a normal match plus the announced shift. */
export interface ShiftingFloorState {
  /** The underlying match. */
  readonly game: GameState;
  /** Squares marked for the next shift, or null when nothing is announced. */
  readonly marks: FloorMarks | null;
  /** What changed on the most recent shift, for the UI to animate. */
  readonly lastShift: { readonly collapsed: Coord | null; readonly opened: Coord | null } | null;
}

/**
 * Converts a row-major index back to a coordinate.
 * @param index - Index into the board.
 * @returns The square position.
 */
function coordOf(index: number): Coord {
  return { row: Math.floor(index / BOARD_SIZE), col: index % BOARD_SIZE };
}

/**
 * Picks a random square holding a given kind of cell.
 * @param board - Row-major cells.
 * @param kind - Cell value to look for.
 * @param rng - Random source.
 * @returns A matching square, or null when there is none.
 */
function pickSquare(board: readonly Cell[], kind: Cell, rng: Rng): Coord | null {
  const indexes = board.flatMap((cell, index) => (cell === kind ? [index] : []));
  return indexes.length === 0 ? null : coordOf(pickRandom(indexes, rng));
}

/**
 * Creates the starting state of a Shifting Floor match.
 * @param boardId - Layout to play on.
 * @returns State with nothing marked yet.
 */
export function createFloorState(boardId: BoardId): ShiftingFloorState {
  return { game: createInitialState(boardId), marks: null, lastShift: null };
}

/**
 * Plays a move, then runs the floor: spares a marked square that got occupied, shifts the
 * floor on the interval, and announces the next shift. The shift happens before the match
 * end checks so that a collapse or an opening wall counts.
 * @param state - Current state; not mutated.
 * @param move - Move for the current player.
 * @param rng - Random source for choosing the marked squares.
 * @returns The new state.
 * @throws If the move is illegal or the match is over.
 */
export function applyFloorMove(state: ShiftingFloorState, move: Move, rng: Rng): ShiftingFloorState {
  const { game } = state;
  const { board: moved, kind } = boardAfterMove(game, move);
  const turn = game.turn + 1;
  let board = moved;
  let marks = state.marks;
  let lastShift: ShiftingFloorState['lastShift'] = null;

  // Occupying the collapse square before it falls saves it, even if it is vacated later.
  if (marks?.collapse && board[indexOf(marks.collapse)] !== 'empty') marks = { ...marks, spared: true };

  if (marks && turn % FLOOR_CONFIG.interval === 0) {
    board = [...board];
    const collapsed = marks.collapse && !marks.spared ? marks.collapse : null;
    if (collapsed) board[indexOf(collapsed)] = 'wall';
    if (marks.open) board[indexOf(marks.open)] = 'empty';
    lastShift = { collapsed, opened: marks.open };
    marks = null;
  }

  if (!marks && turn % FLOOR_CONFIG.interval === FLOOR_CONFIG.interval - FLOOR_CONFIG.warningMoves) {
    marks = { collapse: pickSquare(board, 'empty', rng), open: pickSquare(board, 'wall', rng), spared: false };
  }

  const next = resolveTurn(board, game.current, turn, kind === 'split' ? 0 : game.movesSinceSplit + 1);
  return { game: next, marks, lastShift };
}
