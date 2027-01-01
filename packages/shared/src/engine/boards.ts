import { BOARD_SIZE } from '../config';
import type { BoardId, Cell } from './types';

/** Layouts as text rows: `#` wall, `.` empty. Each is mirrored both ways for fairness. */
export const BOARD_LAYOUTS: Readonly<Record<BoardId, readonly string[]>> = {
  'open-floor': ['.......', '.......', '.......', '.......', '.......', '.......', '.......'],
  'four-pillars': ['.......', '.......', '..#.#..', '.......', '..#.#..', '.......', '.......'],
  'the-cross': ['.......', '...#...', '...#...', '.##.##.', '...#...', '...#...', '.......'],
  diamond: ['.......', '...#...', '.......', '.#.#.#.', '.......', '...#...', '.......'],
  gates: ['...#...', '...#...', '.......', '#.....#', '.......', '...#...', '...#...'],
};

/** All board ids, in the order setup should offer them. */
export const BOARD_IDS: readonly BoardId[] = ['open-floor', 'four-pillars', 'the-cross', 'diamond', 'gates'];

/**
 * Parses text rows into cells. Also understands `1` and `2` (player pieces) so tests can
 * describe whole positions.
 * @param rows - BOARD_SIZE strings of BOARD_SIZE characters.
 * @returns Row-major cells.
 * @throws If the shape is wrong or a character is unknown.
 */
export function parseRows(rows: readonly string[]): Cell[] {
  if (rows.length !== BOARD_SIZE) throw new Error(`Expected ${BOARD_SIZE} rows, got ${rows.length}`);
  const cells: Cell[] = [];
  for (const row of rows) {
    if (row.length !== BOARD_SIZE) throw new Error(`Row "${row}" must be ${BOARD_SIZE} characters`);
    for (const ch of row) {
      if (ch === '.') cells.push('empty');
      else if (ch === '#') cells.push('wall');
      else if (ch === '1') cells.push('p1');
      else if (ch === '2') cells.push('p2');
      else throw new Error(`Unknown board character "${ch}"`);
    }
  }
  return cells;
}

/**
 * Builds the starting board for a layout: player 1 top-left and bottom-right,
 * player 2 top-right and bottom-left.
 * @param id - Layout to use.
 * @returns Row-major cells including the four starting pieces.
 * @throws If a starting corner is a wall.
 */
export function createBoard(id: BoardId): Cell[] {
  const cells = parseRows(BOARD_LAYOUTS[id]);
  const last = BOARD_SIZE - 1;
  const starts: ReadonlyArray<readonly [number, number, Cell]> = [
    [0, 0, 'p1'],
    [last, last, 'p1'],
    [0, last, 'p2'],
    [last, 0, 'p2'],
  ];
  for (const [row, col, owner] of starts) {
    const index = row * BOARD_SIZE + col;
    if (cells[index] !== 'empty') throw new Error(`Layout ${id}: starting corner is blocked`);
    cells[index] = owner;
  }
  return cells;
}
