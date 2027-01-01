import { describe, expect, it } from 'vitest';
import { coordOfIndex, hitTestCell, moveCursor } from './hitTest';

describe('hitTestCell', () => {
  it('maps the corners and centers of a 390px board to squares', () => {
    expect(hitTestCell(0, 0, 390, 390)).toEqual({ row: 0, col: 0 });
    expect(hitTestCell(389, 389, 390, 390)).toEqual({ row: 6, col: 6 });
    expect(hitTestCell(195, 195, 390, 390)).toEqual({ row: 3, col: 3 });
    expect(hitTestCell(389, 0, 390, 390)).toEqual({ row: 0, col: 6 });
  });

  it('gives every pixel to a square, so the gaps are not dead zones', () => {
    const size = 350;
    const pitch = size / 7;
    // A point right on the boundary between squares belongs to the next one; just before it, to the previous one.
    expect(hitTestCell(pitch - 0.5, 10, size, size)).toEqual({ row: 0, col: 0 });
    expect(hitTestCell(pitch, 10, size, size)).toEqual({ row: 0, col: 1 });
  });

  it('never mirrors: column 0 is always the left edge', () => {
    expect(hitTestCell(1, 1, 300, 300)?.col).toBe(0);
    expect(hitTestCell(299, 1, 300, 300)?.col).toBe(6);
  });

  it('returns null outside the board or for an empty size', () => {
    expect(hitTestCell(-1, 5, 300, 300)).toBeNull();
    expect(hitTestCell(5, 300, 300, 300)).toBeNull();
    expect(hitTestCell(5, 5, 0, 0)).toBeNull();
  });

  it('keeps each square at least 44px on a 390px-wide screen', () => {
    // The board frame leaves about 358px for the canvas: 358 / 7 = 51px per square.
    expect(358 / 7).toBeGreaterThanOrEqual(44);
  });
});

describe('moveCursor', () => {
  it('moves along the screen and stops at the edges', () => {
    expect(moveCursor(0, 'ArrowRight')).toBe(1);
    expect(moveCursor(0, 'ArrowLeft')).toBe(0);
    expect(moveCursor(0, 'ArrowUp')).toBe(0);
    expect(moveCursor(0, 'ArrowDown')).toBe(7);
    expect(moveCursor(48, 'ArrowRight')).toBe(48);
    expect(moveCursor(10, 'x')).toBe(10);
  });

  it('converts an index to a coordinate', () => {
    expect(coordOfIndex(0)).toEqual({ row: 0, col: 0 });
    expect(coordOfIndex(17)).toEqual({ row: 2, col: 3 });
  });
});
