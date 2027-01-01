import { GRID } from './types';
import type { CellCoord } from './types';

/**
 * Converts a point inside the board into the square under it. The gaps between squares belong to
 * the nearest square, so every pixel of the board is a tap target and none are dead zones.
 * The board is never mirrored, so column 0 is always on the left, in every language.
 * @param x - Horizontal offset from the board's left edge, in pixels.
 * @param y - Vertical offset from the board's top edge, in pixels.
 * @param width - Board width in pixels.
 * @param height - Board height in pixels.
 * @returns The square, or null when the point is outside the board.
 */
export function hitTestCell(x: number, y: number, width: number, height: number): CellCoord | null {
  if (width <= 0 || height <= 0) return null;
  if (x < 0 || y < 0 || x >= width || y >= height) return null;
  const col = Math.min(GRID - 1, Math.floor((x / width) * GRID));
  const row = Math.min(GRID - 1, Math.floor((y / height) * GRID));
  return { row, col };
}

/**
 * Moves the keyboard cursor one square, clamped to the board.
 * @param index - Current cursor index (row-major).
 * @param key - An arrow key name (`ArrowUp`, `ArrowDown`, `ArrowLeft`, `ArrowRight`).
 * @returns The new index; the same index for other keys or at an edge.
 */
export function moveCursor(index: number, key: string): number {
  const row = Math.floor(index / GRID);
  const col = index % GRID;
  // Arrows always follow the screen: the board never mirrors, even when the page is RTL.
  const next =
    key === 'ArrowUp' ? { row: row - 1, col }
    : key === 'ArrowDown' ? { row: row + 1, col }
    : key === 'ArrowLeft' ? { row, col: col - 1 }
    : key === 'ArrowRight' ? { row, col: col + 1 }
    : { row, col };
  if (next.row < 0 || next.row >= GRID || next.col < 0 || next.col >= GRID) return index;
  return next.row * GRID + next.col;
}

/**
 * Turns a row-major index into a coordinate.
 * @param index - Row-major index.
 * @returns The square.
 */
export function coordOfIndex(index: number): CellCoord {
  return { row: Math.floor(index / GRID), col: index % GRID };
}
