import { describe, expect, it } from 'vitest';
import { AI_CONFIG } from '../config';
import { chooseMove } from './ai';
import type { Difficulty } from './ai';
import { BOARD_IDS, parseRows } from './boards';
import { createRng } from './rng';
import { applyMove, createInitialState, getLegalMoves, indexOf } from './rules';
import type { GameState } from './types';

const EMPTY = '.......';

describe('chooseMove', () => {
  it('always returns a legal move at every difficulty', () => {
    for (const difficulty of ['easy', 'medium', 'hard'] as Difficulty[]) {
      const state = createInitialState('four-pillars');
      const move = chooseMove(state, difficulty, createRng(3));
      expect(getLegalMoves(state)).toContainEqual(move);
    }
  });

  it('throws when there is no legal move', () => {
    const state: GameState = {
      board: parseRows(['1##2###', '#######', '#######', '#######', '#######', '#######', '#######']),
      current: 'p1',
      turn: 0,
      movesSinceSplit: 0,
      passedPlayer: null,
      outcome: null,
    };
    expect(() => chooseMove(state, 'medium', createRng(1))).toThrow();
  });

  it('medium takes the move that converts the most pieces', () => {
    const state: GameState = {
      board: parseRows([EMPTY, '.1.....', '..2.2..', EMPTY, '..2.2..', EMPTY, '......2']),
      current: 'p1',
      turn: 0,
      movesSinceSplit: 0,
      passedPlayer: null,
      outcome: null,
    };
    // Landing on the centre (3,3) touches all four enemy pieces.
    const move = chooseMove(state, 'medium', createRng(5));
    expect(move.to).toEqual({ row: 3, col: 3 });
    expect(state.board[indexOf(move.from)]).toBe('p1');
  });

  it('hard stops searching when the time budget is spent', () => {
    let clock = 0;
    /** @returns A fake time that advances 400ms on every read. */
    const now = (): number => (clock += 400);
    const state = createInitialState('open-floor');
    const move = chooseMove(state, 'hard', createRng(2), now);
    expect(getLegalMoves(state)).toContainEqual(move);
    expect(clock).toBeLessThan(AI_CONFIG.hardBudgetMs * 20);
  });

  it('is deterministic for the same seed', () => {
    const state = createInitialState('gates');
    expect(chooseMove(state, 'medium', createRng(9))).toEqual(chooseMove(state, 'medium', createRng(9)));
  });

  it('medium beats easy over a few full games on every board', () => {
    let mediumWins = 0;
    let games = 0;
    for (const id of BOARD_IDS) {
      let state = createInitialState(id);
      const rng = createRng(11);
      while (!state.outcome) {
        const level: Difficulty = state.current === 'p1' ? 'medium' : 'easy';
        state = applyMove(state, chooseMove(state, level, rng));
      }
      games++;
      if (state.outcome.winner === 'p1') mediumWins++;
    }
    expect(mediumWins).toBeGreaterThanOrEqual(games - 1);
  }, 60_000);
});
