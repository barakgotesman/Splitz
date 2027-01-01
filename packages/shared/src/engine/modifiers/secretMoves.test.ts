import { describe, expect, it } from 'vitest';
import { BOARD_IDS, parseRows } from '../boards';
import { createRng } from '../rng';
import { countPieces, indexOf, legalMovesOn } from '../rules';
import type { Cell } from '../types';
import {
  createSecretMovesState,
  getSecretLegalMoves,
  resolveMoves,
  submitMove,
  submittedPlayers,
} from './secretMoves';
import type { SecretMovesState } from './secretMoves';
import { chooseSecretMove } from './secretMovesAi';

const EMPTY = '.......';

/**
 * Builds a fresh-round state from text rows.
 * @param rows - Seven rows of seven characters.
 * @returns A state awaiting both choices.
 */
function roundFrom(rows: string[]): SecretMovesState {
  return { ...createSecretMovesState('open-floor'), board: parseRows(rows) };
}

describe('resolveMoves', () => {
  it('turns a shared destination into a wall and moves nothing', () => {
    const board = parseRows(['1.....2', EMPTY, EMPTY, EMPTY, EMPTY, EMPTY, EMPTY]);
    const to = { row: 0, col: 3 };
    const r = resolveMoves(board, { p1: { from: { row: 0, col: 0 }, to }, p2: { from: { row: 0, col: 6 }, to } });
    expect(r.collision).toEqual(to);
    expect(r.board[indexOf(to)]).toBe('wall');
    expect(r.board[0]).toBe('p1');
    expect(r.board[6]).toBe('p2');
    expect(r.split).toBe(false);
  });

  it('does not let the two new pieces convert each other', () => {
    const board = parseRows(['1.....2', EMPTY, EMPTY, EMPTY, EMPTY, EMPTY, EMPTY]);
    // Land on adjacent squares (0,2) and (0,3) via jump / split-free moves.
    const r = resolveMoves(board, {
      p1: { from: { row: 0, col: 0 }, to: { row: 0, col: 2 } },
      p2: { from: { row: 0, col: 6 }, to: { row: 0, col: 4 } },
    });
    expect(r.board[2]).toBe('p1');
    expect(r.board[4]).toBe('p2');
    const adjacent = resolveMoves(parseRows(['1.2....', EMPTY, EMPTY, EMPTY, EMPTY, EMPTY, EMPTY]), {
      p1: { from: { row: 0, col: 0 }, to: { row: 1, col: 1 } },
      p2: { from: { row: 0, col: 2 }, to: { row: 1, col: 2 } },
    });
    expect(adjacent.board[indexOf({ row: 1, col: 1 })]).toBe('p1');
    expect(adjacent.board[indexOf({ row: 1, col: 2 })]).toBe('p2');
  });

  it('converts existing enemies from the snapshot with the origin of a jump already empty', () => {
    const board = parseRows(['1......', EMPTY, '..2....', '..2....', EMPTY, EMPTY, '......2']);
    const r = resolveMoves(board, {
      p1: { from: { row: 0, col: 0 }, to: { row: 2, col: 1 } },
      p2: { from: { row: 6, col: 6 }, to: { row: 4, col: 4 } },
    });
    expect(r.board[0]).toBe('empty');
    expect(r.board[indexOf({ row: 2, col: 2 })]).toBe('p1');
    expect(r.board[indexOf({ row: 3, col: 2 })]).toBe('p1');
    expect(r.split).toBe(false);
  });
});

describe('submitMove', () => {
  it('waits for both players and hides who chose what', () => {
    const state = createSecretMovesState('open-floor');
    const a = getSecretLegalMoves(state, 'p1')[0] as NonNullable<ReturnType<typeof getSecretLegalMoves>[0]>;
    const afterOne = submitMove(state, 'p1', a);
    expect(submittedPlayers(afterOne)).toEqual(['p1']);
    expect(afterOne.round).toBe(0);
    expect(getSecretLegalMoves(afterOne, 'p1')).toEqual([]);
    expect(() => submitMove(afterOne, 'p1', a)).toThrow();
  });

  it('resolves the round once both have chosen', () => {
    let state = createSecretMovesState('open-floor');
    state = submitMove(state, 'p1', getSecretLegalMoves(state, 'p1')[0] as never);
    state = submitMove(state, 'p2', getSecretLegalMoves(state, 'p2')[0] as never);
    expect(state.round).toBe(1);
    expect(state.pending).toEqual({ p1: null, p2: null });
    expect(state.lastRound?.moves.p1).not.toBeNull();
  });

  it('rejects illegal moves and a false "none"', () => {
    const state = createSecretMovesState('open-floor');
    expect(() => submitMove(state, 'p1', { from: { row: 3, col: 3 }, to: { row: 3, col: 4 } })).toThrow();
    expect(() => submitMove(state, 'p1', 'none')).toThrow();
  });

  it('auto-skips a player with no legal move and ends when neither can move', () => {
    const stuck = roundFrom(['1.#####', '#######', '#######', '###.###', '#######', '#######', '######2']);
    const start = createSecretMovesState('open-floor');
    expect(start.pending).toEqual({ p1: null, p2: null });
    // p1 has a move; p2 is sealed in and is pre-filled with "none".
    const state: SecretMovesState = {
      ...stuck,
      pending: { p1: null, p2: 'none' },
    };
    const done = submitMove(state, 'p1', { from: { row: 0, col: 0 }, to: { row: 0, col: 1 } });
    expect(done.outcome).toMatchObject({ winner: 'p1', p1: 2, p2: 1 });
  });
});

describe('secret moves AI', () => {
  it('returns a legal move without seeing the opponent choice', () => {
    for (const id of BOARD_IDS) {
      const state = createSecretMovesState(id);
      for (const level of ['easy', 'medium', 'hard'] as const) {
        const move = chooseSecretMove(state.board, 'p2', 0, level, createRng(4));
        expect(legalMovesOn(state.board, 'p2')).toContainEqual(move);
      }
    }
  });

  it('returns null with no legal move', () => {
    const board = parseRows(['1##2###', '#######', '#######', '#######', '#######', '#######', '#######']);
    expect(chooseSecretMove(board, 'p1', 0, 'medium', createRng(1))).toBeNull();
  });

  it('plays full games to completion against itself', () => {
    const rng = createRng(21);
    let state = createSecretMovesState('four-pillars');
    let guard = 0;
    while (!state.outcome && guard++ < 400) {
      // A player with no legal move is pre-filled with "none" when the round starts.
      // Each choice is computed from the current board, since the first submit may end the round.
      const round = state.round;
      for (const player of ['p1', 'p2'] as const) {
        if (state.round !== round || state.outcome || state.pending[player] !== null) continue;
        const level = player === 'p1' ? 'medium' : 'easy';
        const move = chooseSecretMove(state.board, player, state.movesSinceSplit, level, rng);
        state = submitMove(state, player, move ?? 'none');
      }
    }
    expect(state.outcome).not.toBeNull();
    const board: readonly Cell[] = state.board;
    expect(countPieces(board, 'p1') + countPieces(board, 'p2')).toBeGreaterThan(0);
  });
});
