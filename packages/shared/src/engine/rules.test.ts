import { describe, expect, it } from 'vitest';
import { NO_SPLIT_LIMIT } from '../config';
import { parseRows } from './boards';
import { createRng, pickRandom } from './rng';
import { applyMove, countPieces, createInitialState, getLegalMoves, indexOf } from './rules';
import type { GameState, Move, Player } from './types';

/**
 * Builds a state from text rows (`.` empty, `#` wall, `1`/`2` pieces).
 * @param rows - Seven rows of seven characters.
 * @param current - Player to move.
 * @param movesSinceSplit - Consecutive moves without a split.
 * @returns A match state for testing.
 */
function stateFrom(rows: string[], current: Player = 'p1', movesSinceSplit = 0): GameState {
  return { board: parseRows(rows), current, turn: 0, movesSinceSplit, passedPlayer: null, outcome: null };
}

const EMPTY = '.......';

describe('initial state', () => {
  it('gives player 1 the first move with split and jump options', () => {
    const state = createInitialState('open-floor');
    expect(state.current).toBe('p1');
    // Each corner piece: 3 splits + 5 jumps on open floor, minus the off-board squares.
    const moves = getLegalMoves(state);
    expect(moves.length).toBeGreaterThan(0);
    expect(moves.every((m) => state.board[indexOf(m.from)] === 'p1')).toBe(true);
  });
});

describe('moves', () => {
  it('split keeps the original piece', () => {
    const state = stateFrom(['1......', EMPTY, EMPTY, EMPTY, EMPTY, EMPTY, '......2']);
    const next = applyMove(state, { from: { row: 0, col: 0 }, to: { row: 1, col: 1 } });
    expect(next.board[0]).toBe('p1');
    expect(next.board[indexOf({ row: 1, col: 1 })]).toBe('p1');
    expect(next.movesSinceSplit).toBe(0);
    expect(next.current).toBe('p2');
  });

  it('jump vacates the origin and may pass over walls and pieces', () => {
    const state = stateFrom(['1#.....', '2......', EMPTY, EMPTY, EMPTY, EMPTY, '......2']);
    const next = applyMove(state, { from: { row: 0, col: 0 }, to: { row: 0, col: 2 } });
    expect(next.board[0]).toBe('empty');
    expect(next.board[2]).toBe('p1');
    expect(next.movesSinceSplit).toBe(1);
  });

  it('converts all adjacent enemies including diagonals, and only those', () => {
    const state = stateFrom(['1......', '.2.....', '.22....', EMPTY, '....2..', EMPTY, '......1']);
    const next = applyMove(state, { from: { row: 0, col: 0 }, to: { row: 1, col: 0 } });
    expect(next.board[indexOf({ row: 1, col: 1 })]).toBe('p1');
    expect(next.board[indexOf({ row: 2, col: 1 })]).toBe('p1');
    expect(next.board[indexOf({ row: 2, col: 2 })]).toBe('p2');
    expect(next.board[indexOf({ row: 4, col: 4 })]).toBe('p2');
  });

  it('does not mutate the previous state', () => {
    const state = createInitialState('open-floor');
    const snapshot = [...state.board];
    applyMove(state, getLegalMoves(state)[0] as Move);
    expect(state.board).toEqual(snapshot);
    expect(state.current).toBe('p1');
  });

  it('rejects illegal moves', () => {
    const state = stateFrom(['1......', EMPTY, EMPTY, '...#...', EMPTY, EMPTY, '......2']);
    const from = { row: 0, col: 0 };
    expect(() => applyMove(state, { from, to: { row: 3, col: 3 } })).toThrow(); // wall, too far
    expect(() => applyMove(state, { from, to: { row: 0, col: 3 } })).toThrow(); // distance 3
    expect(() => applyMove(state, { from, to: from })).toThrow(); // stays put
    expect(() => applyMove(state, { from: { row: 6, col: 6 }, to: { row: 5, col: 5 } })).toThrow(); // not yours
    expect(() => applyMove(state, { from, to: { row: -1, col: 0 } })).toThrow(); // off board
  });

  it('cannot move onto an occupied square', () => {
    const state = stateFrom(['12.....', EMPTY, EMPTY, EMPTY, EMPTY, EMPTY, '......2']);
    expect(() => applyMove(state, { from: { row: 0, col: 0 }, to: { row: 0, col: 1 } })).toThrow();
  });
});

describe('passing and match end', () => {
  it('skips a player with no legal move', () => {
    // p2's lone piece is sealed in by walls, while p1 keeps moving.
    const state = stateFrom(['2######', '#######', '#######', '#######', '#######', '#######', '....1..']);
    const next = applyMove(state, { from: { row: 6, col: 4 }, to: { row: 6, col: 3 } });
    expect(next.current).toBe('p1');
    expect(next.passedPlayer).toBe('p2');
    expect(next.outcome).toBeNull();
  });

  it('ends when no empty squares remain and scores by piece count', () => {
    const state = stateFrom(['1111111', '1111111', '1111111', '2222222', '2222222', '2222222', '111111.']);
    const next = applyMove(state, { from: { row: 6, col: 5 }, to: { row: 6, col: 6 } });
    expect(next.outcome?.winner).toBe('p1');
    expect(next.outcome).toMatchObject({ p1: countPieces(next.board, 'p1'), p2: countPieces(next.board, 'p2') });
    expect(() => applyMove(next, { from: { row: 0, col: 0 }, to: { row: 0, col: 1 } })).toThrow();
  });

  it('ends when a player loses every piece', () => {
    const state = stateFrom(['1......', '.2.....', EMPTY, EMPTY, EMPTY, EMPTY, EMPTY]);
    const next = applyMove(state, { from: { row: 0, col: 0 }, to: { row: 0, col: 1 } });
    expect(next.outcome).toMatchObject({ winner: 'p1', p1: 3, p2: 0 });
  });

  it('ends when neither player can move, even with empty squares left', () => {
    // After p1 splits, the lone empty centre square is out of reach for both sides.
    const state = stateFrom(['1.#####', '#######', '#######', '###.###', '#######', '#######', '######2']);
    const next = applyMove(state, { from: { row: 0, col: 0 }, to: { row: 0, col: 1 } });
    expect(next.board).toContain('empty');
    expect(next.outcome).toMatchObject({ winner: 'p1', p1: 2, p2: 1 });
  });

  it('ends after the no-split limit and draws on equal pieces', () => {
    const state = stateFrom(['1.....2', EMPTY, EMPTY, EMPTY, EMPTY, EMPTY, EMPTY], 'p1', NO_SPLIT_LIMIT - 1);
    const next = applyMove(state, { from: { row: 0, col: 0 }, to: { row: 0, col: 2 } });
    expect(next.outcome).toMatchObject({ winner: 'draw', p1: 1, p2: 1 });
  });

  it('resets the no-split counter on a split', () => {
    const state = stateFrom(['1.....2', EMPTY, EMPTY, EMPTY, EMPTY, EMPTY, EMPTY], 'p1', 50);
    const next = applyMove(state, { from: { row: 0, col: 0 }, to: { row: 0, col: 1 } });
    expect(next.movesSinceSplit).toBe(0);
  });
});

describe('full random playouts', () => {
  it('always terminate with a consistent outcome', () => {
    const rng = createRng(42);
    for (const id of ['open-floor', 'four-pillars', 'the-cross', 'diamond', 'gates'] as const) {
      let state = createInitialState(id);
      let guard = 0;
      while (!state.outcome && guard++ < 1000) state = applyMove(state, pickRandom(getLegalMoves(state), rng));
      expect(state.outcome).not.toBeNull();
      expect(state.outcome?.p1).toBe(countPieces(state.board, 'p1'));
    }
  });
});

describe('rng', () => {
  it('is deterministic for a seed', () => {
    const a = createRng(7);
    const b = createRng(7);
    expect([a.next(), a.next(), a.next()]).toEqual([b.next(), b.next(), b.next()]);
  });

  it('pickRandom throws on an empty list', () => {
    expect(() => pickRandom([], createRng(1))).toThrow();
  });
});
