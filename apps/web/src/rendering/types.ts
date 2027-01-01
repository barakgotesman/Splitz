import type { BlobId } from '../storage';

/** Number of squares along one side of the board. Mirrors the engine's board size (rendering holds no rules). */
export const GRID = 7;

/** A square position, 0-based, origin top-left. Structurally equal to the engine's coordinate. */
export interface CellCoord {
  readonly row: number;
  readonly col: number;
}

/** What the square is made of. `fog` is a square the viewer cannot see. */
export type Terrain = 'floor' | 'wall' | 'fog';

/** How a square is emphasized for input. Decided by the game screen, never by the renderer. */
export type Highlight = 'none' | 'selected' | 'split' | 'jump' | 'target';

/** A Shifting Floor marker. */
export type FloorMark = 'none' | 'collapse' | 'open' | 'spared';

/** Something drawn on top of the square for Secret Moves. */
export type Overlay =
  | { readonly type: 'none' }
  /** The viewer's own pending choice, drawn as a translucent blob. */
  | { readonly type: 'ghost'; readonly blob: BlobId }
  /** A revealed move destination, drawn as a ring in the mover's color. */
  | { readonly type: 'reveal'; readonly blob: BlobId }
  /** Both players chose this square and it became a wall. */
  | { readonly type: 'collision' };

/** A blob standing on a square. */
export interface PieceScene {
  readonly blob: BlobId;
  readonly shielded: boolean;
}

/** Everything the renderer needs to draw one square. */
export interface CellScene {
  readonly terrain: Terrain;
  readonly piece: PieceScene | null;
  readonly highlight: Highlight;
  readonly mark: FloorMark;
  readonly overlay: Overlay;
}

/** A full board to draw: row-major cells plus the keyboard cursor. */
export interface BoardScene {
  readonly cells: readonly CellScene[];
  /** Index of the square the keyboard cursor is on, or null. */
  readonly cursor: number | null;
}

/** A blank square. */
export const EMPTY_CELL: CellScene = {
  terrain: 'floor',
  piece: null,
  highlight: 'none',
  mark: 'none',
  overlay: { type: 'none' },
};
