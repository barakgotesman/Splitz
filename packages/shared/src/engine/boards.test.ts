import { describe, expect, it } from 'vitest';
import { BOARD_SIZE } from '../config';
import { BOARD_IDS, BOARD_LAYOUTS, createBoard, parseRows } from './boards';
import { indexOf } from './rules';

describe('board layouts', () => {
  for (const id of BOARD_IDS) {
    const rows = BOARD_LAYOUTS[id];

    it(`${id} is mirrored left-right and top-bottom`, () => {
      for (let r = 0; r < BOARD_SIZE; r++) {
        for (let c = 0; c < BOARD_SIZE; c++) {
          const ch = rows[r]?.[c];
          expect(rows[r]?.[BOARD_SIZE - 1 - c]).toBe(ch);
          expect(rows[BOARD_SIZE - 1 - r]?.[c]).toBe(ch);
        }
      }
    });

    it(`${id} has every open square reachable by moves`, () => {
      const cells = createBoard(id);
      const seen = new Set<number>([0]);
      const queue = [0];
      while (queue.length > 0) {
        const at = queue.pop() as number;
        const row = Math.floor(at / BOARD_SIZE);
        const col = at % BOARD_SIZE;
        for (let dr = -2; dr <= 2; dr++) {
          for (let dc = -2; dc <= 2; dc++) {
            const to = { row: row + dr, col: col + dc };
            if (to.row < 0 || to.row >= BOARD_SIZE || to.col < 0 || to.col >= BOARD_SIZE) continue;
            const i = indexOf(to);
            if (cells[i] !== 'wall' && !seen.has(i)) {
              seen.add(i);
              queue.push(i);
            }
          }
        }
      }
      expect(seen.size).toBe(cells.filter((c) => c !== 'wall').length);
    });

    it(`${id} starts with two pieces per player in the right corners`, () => {
      const cells = createBoard(id);
      const last = BOARD_SIZE - 1;
      expect(cells[indexOf({ row: 0, col: 0 })]).toBe('p1');
      expect(cells[indexOf({ row: last, col: last })]).toBe('p1');
      expect(cells[indexOf({ row: 0, col: last })]).toBe('p2');
      expect(cells[indexOf({ row: last, col: 0 })]).toBe('p2');
      expect(cells.filter((c) => c === 'p1')).toHaveLength(2);
      expect(cells.filter((c) => c === 'p2')).toHaveLength(2);
    });
  }

  it('parseRows rejects bad shapes and characters', () => {
    expect(() => parseRows(['.......'])).toThrow();
    expect(() => parseRows(Array(7).fill('......'))).toThrow();
    expect(() => parseRows(Array(7).fill('......x'))).toThrow();
  });
});
