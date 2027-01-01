import { BOARD_SIZE, FLOOR_CONFIG, canBlock, indexOf, moveKind } from '@splitz/shared';
import type { Cell, Coord, Match, MatchView, Move, Outcome, Player } from '@splitz/shared';
import type { BlobId } from '../../storage';
import { EMPTY_CELL } from '../../rendering';
import type { BoardScene, CellScene, Overlay } from '../../rendering';
import { movesFrom } from './interaction';
import type { Interaction } from './interaction';

/** A cell as one player sees it: fog adds `hidden`. */
export type SeenCell = Cell | 'hidden';

/**
 * Reads the board out of a view.
 * @param view - What one player may see.
 * @returns Row-major cells; squares in fog are `hidden`.
 */
export function viewBoard(view: MatchView): readonly SeenCell[] {
  switch (view.modifier) {
    case 'secret-moves':
      return view.board;
    case 'fog':
      return view.view.board;
    case 'none':
      return view.state.board;
    case 'shifting-floor':
    case 'power-cards':
      return view.state.game.board;
  }
}

/**
 * Reads the outcome out of a view.
 * @param view - What one player may see.
 * @returns The outcome, or null while the match is on.
 */
export function viewOutcome(view: MatchView): Outcome | null {
  switch (view.modifier) {
    case 'secret-moves':
      return view.outcome;
    case 'fog':
      return view.view.outcome;
    case 'none':
      return view.state.outcome;
    case 'shifting-floor':
    case 'power-cards':
      return view.state.game.outcome;
  }
}

/** Piece counts of both seats as one viewer sees them; null means "not known to this viewer". */
export type Scores = Readonly<Record<Player, number | null>>;

/**
 * Counts the pieces each seat has, as the viewer sees them. In Fog the opponent's count is hidden
 * until the match ends, because counting visible pieces would leak a partial number.
 * @param view - What the viewer may see.
 * @returns The score of each seat.
 */
export function scoresOf(view: MatchView): Scores {
  const outcome = viewOutcome(view);
  if (outcome) return { p1: outcome.p1, p2: outcome.p2 };
  const board = viewBoard(view);
  /**
   * Counts one seat's visible pieces.
   * @param seat - The seat.
   * @returns The number of pieces.
   */
  const count = (seat: Player): number => board.filter((cell) => cell === seat).length;
  if (view.modifier === 'fog') {
    return { p1: view.viewer === 'p1' ? count('p1') : null, p2: view.viewer === 'p2' ? count('p2') : null };
  }
  return { p1: count('p1'), p2: count('p2') };
}

/**
 * Formats a square like a chess square: column letter and row number (A1 is top-left).
 * Latin characters and digits only, so it reads the same in both languages.
 * @param at - The square.
 * @returns For example `B3`.
 */
export function coordLabel(at: Coord): string {
  return `${String.fromCharCode(65 + at.col)}${at.row + 1}`;
}

/** Everything needed to draw the board from one viewer's perspective. */
export interface SceneInput {
  readonly view: MatchView;
  readonly viewer: Player;
  readonly blobs: Readonly<Record<Player, BlobId>>;
  /** The full match, used only to ask the engine which squares are legal for the viewer. */
  readonly match: Match;
  /** The viewer's legal moves right now. */
  readonly legal: readonly Move[];
  readonly interaction: Interaction;
  /** Show the previous Secret Moves round's moves and collision. */
  readonly showReveal: boolean;
}

/**
 * Builds the renderer's scene from a player's view. It maps what the engine says onto what the
 * renderer draws: no rules are decided here.
 * @param input - The view and the player's interaction.
 * @returns The board scene.
 */
export function buildScene(input: SceneInput): BoardScene {
  const { view, viewer, blobs, match, legal, interaction } = input;
  const board = viewBoard(view);
  const cells: CellScene[] = board.map((cell) => {
    if (cell === 'hidden') return { ...EMPTY_CELL, terrain: 'fog' };
    if (cell === 'wall') return { ...EMPTY_CELL, terrain: 'wall' };
    if (cell === 'empty') return EMPTY_CELL;
    return { ...EMPTY_CELL, piece: { blob: blobs[cell], shielded: false } };
  });

  /**
   * Updates one square of the scene.
   * @param at - The square.
   * @param change - Fields to change.
   * @returns Nothing.
   */
  function patch(at: Coord, change: Partial<CellScene>): void {
    const index = indexOf(at);
    const cell = cells[index];
    if (cell) cells[index] = { ...cell, ...change };
  }

  if (view.modifier === 'power-cards' && view.state.shield) {
    const at = view.state.shield.at;
    const cell = cells[indexOf(at)];
    if (cell?.piece) patch(at, { piece: { ...cell.piece, shielded: true } });
  }

  if (view.modifier === 'shifting-floor' && view.state.marks) {
    const { collapse, open, spared } = view.state.marks;
    if (collapse) patch(collapse, { mark: spared ? 'spared' : 'collapse' });
    if (open) patch(open, { mark: 'open' });
  }

  if (view.modifier === 'secret-moves' && input.showReveal && view.lastRound) {
    for (const seat of ['p1', 'p2'] as const) {
      const move = view.lastRound.moves[seat];
      if (move) patch(move.to, { overlay: { type: 'reveal', blob: blobs[seat] } });
    }
    if (view.lastRound.collision) patch(view.lastRound.collision, { overlay: { type: 'collision' } });
  }

  if (interaction.cardMode) {
    for (let index = 0; index < cells.length; index++) {
      const cell = board[index];
      const at = { row: Math.floor(index / BOARD_SIZE), col: index % BOARD_SIZE };
      const ok =
        interaction.cardMode === 'shield'
          ? cell === viewer
          : cell === 'empty' && match.modifier === 'power-cards' && canBlock(match.state, at);
      if (ok) patch(at, { highlight: 'target' });
    }
  } else {
    for (const move of movesFrom(legal, interaction.selected)) {
      patch(move.to, { highlight: moveKind(move) });
    }
    if (interaction.selected) patch(interaction.selected, { highlight: 'selected' });
    if (interaction.choice) {
      const ghost: Overlay = { type: 'ghost', blob: blobs[viewer] };
      patch(interaction.choice.to, { overlay: ghost });
    }
  }
  return { cells, cursor: null };
}

/**
 * Counts the turns before the Shifting Floor next changes.
 * @param turn - Moves made so far.
 * @returns A number from 1 to the floor interval.
 */
export function floorTurnsLeft(turn: number): number {
  return FLOOR_CONFIG.interval - (turn % FLOOR_CONFIG.interval);
}
