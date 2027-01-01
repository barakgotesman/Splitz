import { describe, expect, it } from 'vitest';
import { BOARD_IDS, parseRows } from '../boards';
import { createRng } from '../rng';
import { applyMove, createInitialState, getLegalMoves, indexOf } from '../rules';
import type { GameState, Player } from '../types';
import { FOG_VISION, fogView, stateFromView, visibleIndexes } from './fog';
import { chooseFogMove } from './fogAi';

const EMPTY = '.......';

/**
 * Builds a match state from text rows.
 * @param rows - Seven rows of seven characters.
 * @param current - Player to move.
 * @returns A state for testing.
 */
function stateFrom(rows: string[], current: Player = 'p1'): GameState {
  return { ...createInitialState('open-floor'), board: parseRows(rows), current };
}

describe('fog view', () => {
  it('shows squares within distance 2 of own pieces and hides the rest', () => {
    const state = stateFrom(['1......', EMPTY, EMPTY, EMPTY, EMPTY, EMPTY, '......2']);
    const view = fogView(state, 'p1');
    expect(FOG_VISION).toBe(2);
    expect(view.board[indexOf({ row: 2, col: 2 })]).toBe('empty');
    expect(view.board[indexOf({ row: 0, col: 2 })]).toBe('empty');
    expect(view.board[indexOf({ row: 3, col: 3 })]).toBe('hidden');
    expect(view.board[indexOf({ row: 0, col: 3 })]).toBe('hidden');
  });

  it('always shows walls, even far away', () => {
    const state = stateFrom(['1......', EMPTY, EMPTY, EMPTY, EMPTY, EMPTY, '.....#2']);
    expect(fogView(state, 'p1').board[indexOf({ row: 6, col: 5 })]).toBe('wall');
  });

  it('shows an enemy piece in range and hides one out of range, with no leak', () => {
    const state = stateFrom(['1.2....', EMPTY, EMPTY, EMPTY, EMPTY, EMPTY, '......2']);
    const view = fogView(state, 'p1');
    expect(view.board[indexOf({ row: 0, col: 2 })]).toBe('p2');
    expect(view.board[indexOf({ row: 6, col: 6 })]).toBe('hidden');
    // Exactly the one visible enemy appears anywhere in the serialised view.
    expect(JSON.stringify(view).match(/"p2"/g)).toHaveLength(1);
  });

  it('hides nothing from the viewer about their own pieces', () => {
    for (const id of BOARD_IDS) {
      const state = createInitialState(id);
      for (const viewer of ['p1', 'p2'] as const) {
        const view = fogView(state, viewer);
        state.board.forEach((cell, i) => {
          if (cell === viewer) expect(view.board[i]).toBe(viewer);
        });
        const visible = visibleIndexes(state.board, viewer);
        expect(view.board.filter((c) => c === 'hidden').length).toBe(
          state.board.filter((c, i) => c !== 'wall' && !visible.has(i)).length,
        );
      }
    }
  });

  it('reveals the whole board once the match is over', () => {
    const over: GameState = {
      ...stateFrom(['1......', EMPTY, EMPTY, EMPTY, EMPTY, EMPTY, '......2']),
      outcome: { winner: 'draw', p1: 1, p2: 1 },
    };
    expect(fogView(over, 'p1').board).not.toContain('hidden');
  });
});

describe('fog AI', () => {
  it('cannot peek: the same view gives the same move whatever hides in the fog', () => {
    const a = stateFrom(['1......', EMPTY, EMPTY, EMPTY, EMPTY, '...2...', '......2']);
    const b = stateFrom(['1......', EMPTY, EMPTY, EMPTY, EMPTY, '.2.....', '.....2.']);
    const viewA = fogView(a, 'p1');
    expect(viewA).toEqual(fogView(b, 'p1'));
    for (const level of ['easy', 'medium', 'hard'] as const) {
      expect(chooseFogMove(viewA, level, createRng(8))).toEqual(chooseFogMove(fogView(b, 'p1'), level, createRng(8)));
    }
  });

  it('returns a move that is legal on the true board', () => {
    for (const id of BOARD_IDS) {
      const state = createInitialState(id);
      const move = chooseFogMove(fogView(state, 'p1'), 'medium', createRng(3));
      expect(getLegalMoves(state)).toContainEqual(move);
    }
  });

  it('refuses to move out of turn', () => {
    const state = createInitialState('open-floor');
    expect(() => chooseFogMove(fogView(state, 'p2'), 'easy', createRng(1))).toThrow();
  });

  it('rebuilds a state with hidden squares treated as empty', () => {
    const view = fogView(stateFrom(['1......', EMPTY, EMPTY, EMPTY, EMPTY, EMPTY, '......2']), 'p1');
    expect(stateFromView(view).board[indexOf({ row: 6, col: 6 })]).toBe('empty');
  });

  it('plays full fogged games to a finish on every board', () => {
    for (const id of BOARD_IDS) {
      const rng = createRng(13);
      let state = createInitialState(id);
      let guard = 0;
      while (!state.outcome && guard++ < 1500) {
        state = applyMove(state, chooseFogMove(fogView(state, state.current), 'easy', rng));
      }
      expect(state.outcome).not.toBeNull();
    }
  });
});
