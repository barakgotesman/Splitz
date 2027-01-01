import { describe, expect, it } from 'vitest';
import { chooseMove } from '../ai';
import { BOARD_IDS, parseRows } from '../boards';
import { createRng } from '../rng';
import { indexOf } from '../rules';
import type { GameState, Move, Player } from '../types';
import {
  applyExtraSplit,
  applyPowerMove,
  availableCards,
  createPowerState,
  getPowerLegalMoves,
  playCard,
} from './powerCards';
import type { PowerCardsState } from './powerCards';
import { chooseCardPlay, chooseExtraSplit } from './powerCardsAi';

const EMPTY = '.......';

/**
 * Builds a Power Cards state from text rows.
 * @param rows - Seven rows of seven characters.
 * @param current - Player to move.
 * @returns A fresh state with all cards available.
 */
function stateFrom(rows: string[], current: Player = 'p1'): PowerCardsState {
  const base = createPowerState('open-floor');
  const game: GameState = { ...base.game, board: parseRows(rows), current };
  return { ...base, game };
}

describe('cards', () => {
  it('gives each player one of each and allows only one card per turn', () => {
    const state = stateFrom(['1.....2', EMPTY, EMPTY, EMPTY, EMPTY, EMPTY, '2.....1']);
    expect(availableCards(state, 'p1')).toEqual(['shield', 'block', 'double']);
    const played = playCard(state, { card: 'double' });
    expect(availableCards(played, 'p1')).toEqual(['shield', 'block']);
    expect(availableCards(played, 'p2')).toHaveLength(3);
    expect(() => playCard(played, { card: 'block', at: { row: 3, col: 3 } })).toThrow();
  });

  it('cannot reuse a card, and the per-turn flag resets on the next turn', () => {
    let state = stateFrom(['1.....2', EMPTY, EMPTY, EMPTY, EMPTY, EMPTY, '2.....1']);
    state = playCard(state, { card: 'shield', at: { row: 0, col: 0 } });
    state = applyPowerMove(state, { from: { row: 0, col: 0 }, to: { row: 0, col: 1 } });
    expect(state.game.current).toBe('p2');
    expect(state.cardPlayedThisTurn).toBe(false);
    state = applyPowerMove(state, { from: { row: 0, col: 6 }, to: { row: 0, col: 5 } });
    expect(() => playCard(state, { card: 'shield', at: { row: 0, col: 1 } })).toThrow();
  });
});

describe('block', () => {
  it('turns an empty square into a wall without ending the turn', () => {
    const state = stateFrom(['1.....2', EMPTY, EMPTY, EMPTY, EMPTY, EMPTY, '2.....1']);
    const next = playCard(state, { card: 'block', at: { row: 3, col: 3 } });
    expect(next.game.board[indexOf({ row: 3, col: 3 })]).toBe('wall');
    expect(next.game.current).toBe('p1');
    expect(next.game.turn).toBe(0);
    expect(getPowerLegalMoves(next).length).toBeGreaterThan(0);
  });

  it('rejects occupied squares, walls and a block that would leave you stuck', () => {
    const state = stateFrom(['1.#####', '#######', '#######', '#######', '#######', '#######', '######2']);
    expect(() => playCard(state, { card: 'block', at: { row: 0, col: 0 } })).toThrow();
    expect(() => playCard(state, { card: 'block', at: { row: 0, col: 2 } })).toThrow();
    // (0,1) is the only square p1 can move to.
    expect(() => playCard(state, { card: 'block', at: { row: 0, col: 1 } })).toThrow();
  });
});

describe('shield', () => {
  const rows = ['1......', EMPTY, '..1....', EMPTY, '....2..', EMPTY, '......2'];

  it('protects the chosen piece during the opponent next turn, then expires', () => {
    let state = stateFrom(rows);
    state = playCard(state, { card: 'shield', at: { row: 2, col: 2 } });
    state = applyPowerMove(state, { from: { row: 0, col: 0 }, to: { row: 0, col: 1 } });
    expect(state.shield?.at).toEqual({ row: 2, col: 2 });
    // p2 lands next to the shielded piece: it must stay p1.
    state = applyPowerMove(state, { from: { row: 4, col: 4 }, to: { row: 3, col: 3 } });
    expect(state.game.board[indexOf({ row: 2, col: 2 })]).toBe('p1');
    expect(state.shield).toBeNull();
  });

  it('without a shield the same move converts the piece', () => {
    let state = stateFrom(rows);
    state = applyPowerMove(state, { from: { row: 0, col: 0 }, to: { row: 0, col: 1 } });
    state = applyPowerMove(state, { from: { row: 4, col: 4 }, to: { row: 3, col: 3 } });
    expect(state.game.board[indexOf({ row: 2, col: 2 })]).toBe('p2');
  });

  it('needs your own piece and is lost when the piece jumps away', () => {
    const state = stateFrom(rows);
    expect(() => playCard(state, { card: 'shield', at: { row: 4, col: 4 } })).toThrow();
    expect(() => playCard(state, { card: 'shield', at: { row: 5, col: 5 } })).toThrow();
    const shielded = playCard(state, { card: 'shield', at: { row: 2, col: 2 } });
    const moved = applyPowerMove(shielded, { from: { row: 2, col: 2 }, to: { row: 2, col: 4 } });
    expect(moved.shield).toBeNull();
  });
});

describe('double', () => {
  it('grants one extra split after the move, and it must be a split', () => {
    let state = stateFrom(['1......', EMPTY, EMPTY, EMPTY, EMPTY, EMPTY, '......2']);
    state = playCard(state, { card: 'double' });
    state = applyPowerMove(state, { from: { row: 0, col: 0 }, to: { row: 0, col: 2 } }); // a jump
    expect(state.extraSplitDue).toBe(true);
    expect(state.game.current).toBe('p1');
    expect(state.game.turn).toBe(0);
    expect(() => applyPowerMove(state, { from: { row: 0, col: 2 }, to: { row: 1, col: 2 } })).toThrow();
    expect(() => applyExtraSplit(state, { from: { row: 0, col: 2 }, to: { row: 0, col: 4 } })).toThrow();
    state = applyExtraSplit(state, { from: { row: 0, col: 2 }, to: { row: 1, col: 2 } });
    expect(state.game.current).toBe('p2');
    expect(state.game.turn).toBe(1);
    expect(state.extraSplitDue).toBe(false);
  });

  it('skips the extra split when none is possible', () => {
    // After p1 splits into the last empty square, no split remains.
    let state = stateFrom(['1.#####', '#######', '#######', '#######', '#######', '#######', '######2']);
    state = playCard(state, { card: 'double' });
    state = applyPowerMove(state, { from: { row: 0, col: 0 }, to: { row: 0, col: 1 } });
    expect(state.extraSplitDue).toBe(false);
    expect(state.game.outcome).not.toBeNull();
  });

  it('keeps the opponent shield during the extra split too', () => {
    const rows = ['2......', EMPTY, '..1....', EMPTY, EMPTY, EMPTY, '......1'];
    let state = stateFrom(rows, 'p1');
    state = playCard(state, { card: 'shield', at: { row: 2, col: 2 } });
    state = applyPowerMove(state, { from: { row: 6, col: 6 }, to: { row: 6, col: 5 } });
    state = playCard(state, { card: 'double' });
    state = applyPowerMove(state, { from: { row: 0, col: 0 }, to: { row: 1, col: 1 } });
    state = applyExtraSplit(state, { from: { row: 1, col: 1 }, to: { row: 1, col: 2 } });
    expect(state.game.board[indexOf({ row: 2, col: 2 })]).toBe('p1');
  });
});

describe('power cards AI', () => {
  it('blocks the square where the opponent would convert the most', () => {
    // p2 landing on (3,3) would touch four p1 pieces; p1 gains nothing there itself.
    const state = stateFrom([EMPTY, EMPTY, '..1.1..', EMPTY, '..1.1..', '.....2.', EMPTY]);
    expect(chooseCardPlay(state, 'medium', createRng(2))).toEqual({ card: 'block', at: { row: 3, col: 3 } });
  });

  it('never plays a second card in a turn and only returns valid plays', () => {
    for (const id of BOARD_IDS) {
      const state = createPowerState(id);
      for (const level of ['easy', 'medium', 'hard'] as const) {
        const play = chooseCardPlay(state, level, createRng(6));
        if (play) expect(() => playCard(state, play)).not.toThrow();
      }
      const carded = playCard(state, { card: 'double' });
      expect(chooseCardPlay(carded, 'hard', createRng(1))).toBeNull();
    }
  });

  it('plays full AI games with cards to a finish on every board', () => {
    for (const id of BOARD_IDS) {
      const rng = createRng(31);
      let state = createPowerState(id);
      let guard = 0;
      while (!state.game.outcome && guard++ < 1500) {
        const play = chooseCardPlay(state, guard % 2 ? 'medium' : 'easy', rng);
        if (play) state = playCard(state, play);
        state = applyPowerMove(state, chooseMove(state.game, 'easy', rng) as Move);
        if (state.extraSplitDue) state = applyExtraSplit(state, chooseExtraSplit(state, rng));
      }
      expect(state.game.outcome).not.toBeNull();
    }
  });
});
