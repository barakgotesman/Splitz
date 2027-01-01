import { describe, expect, it } from 'vitest';
import { FLOOR_CONFIG } from '../../config';
import { chooseMove } from '../ai';
import { BOARD_IDS } from '../boards';
import { createRng } from '../rng';
import { getLegalMoves, indexOf } from '../rules';
import type { Move } from '../types';
import { applyFloorMove, createFloorState } from './shiftingFloor';
import type { ShiftingFloorState } from './shiftingFloor';

/**
 * Plays the first legal move of the current player.
 * @param state - Floor state.
 * @param rng - Random source for the floor.
 * @returns The next state.
 */
function playFirst(state: ShiftingFloorState, rng = createRng(1)): ShiftingFloorState {
  return applyFloorMove(state, getLegalMoves(state.game)[0] as Move, rng);
}

/**
 * Plays a number of moves.
 * @param moves - How many moves to play.
 * @param boardId - Layout to start from.
 * @param seed - Seed for the floor's random choices.
 * @returns The state after those moves.
 */
function playMoves(moves: number, boardId: Parameters<typeof createFloorState>[0] = 'four-pillars', seed = 5) {
  const rng = createRng(seed);
  let state = createFloorState(boardId);
  for (let i = 0; i < moves; i++) state = playFirst(state, rng);
  return state;
}

describe('shifting floor', () => {
  it('announces two squares the configured number of moves before the shift', () => {
    const at = FLOOR_CONFIG.interval - FLOOR_CONFIG.warningMoves;
    expect(playMoves(at - 1).marks).toBeNull();
    const marked = playMoves(at);
    expect(marked.marks?.collapse).not.toBeNull();
    expect(marked.marks?.open).not.toBeNull();
    expect(marked.game.board[indexOf(marked.marks?.collapse as never)]).toBe('empty');
    expect(marked.game.board[indexOf(marked.marks?.open as never)]).toBe('wall');
  });

  it('shifts on the interval: one square closes, one opens, marks clear', () => {
    const before = playMoves(FLOOR_CONFIG.interval - 1);
    const marks = before.marks;
    const after = playFirst(before, createRng(99));
    expect(after.lastShift?.opened).toEqual(marks?.open);
    expect(after.game.board[indexOf(marks?.open as never)]).toBe('empty');
    // Floor moves can only spare the collapse square if someone occupied it.
    if (after.lastShift?.collapsed) expect(after.game.board[indexOf(after.lastShift.collapsed)]).toBe('wall');
    expect(after.marks).toBeNull();
  });

  it('spares a marked square that was occupied before it collapsed', () => {
    const rng = createRng(1);
    let state = playMoves(FLOOR_CONFIG.interval - FLOOR_CONFIG.warningMoves);
    const target = state.marks?.collapse as never;
    // Play until the shift, steering whoever is to move onto the marked square if they can.
    while (!state.lastShift) {
      const moves = getLegalMoves(state.game);
      const onto = moves.find((m) => indexOf(m.to) === indexOf(target));
      state = applyFloorMove(state, onto ?? (moves[0] as Move), rng);
      if (state.game.outcome) break;
    }
    const occupied = state.game.board[indexOf(target)] !== 'empty';
    if (occupied) expect(state.lastShift?.collapsed).toBeNull();
  });

  it('marks no wall to open on a board without walls', () => {
    const marked = playMoves(FLOOR_CONFIG.interval - FLOOR_CONFIG.warningMoves, 'open-floor');
    expect(marked.marks?.open).toBeNull();
    expect(marked.marks?.collapse).not.toBeNull();
  });

  it('is deterministic for a seed and never mutates the previous state', () => {
    const a = playMoves(12, 'gates', 8);
    const b = playMoves(12, 'gates', 8);
    expect(a).toEqual(b);
    const start = createFloorState('gates');
    const snapshot = [...start.game.board];
    playFirst(start);
    expect(start.game.board).toEqual(snapshot);
  });

  it('plays full AI games on every board to a finish', () => {
    for (const id of BOARD_IDS) {
      const rng = createRng(17);
      let state = createFloorState(id);
      let guard = 0;
      while (!state.game.outcome && guard++ < 1500) {
        const move = chooseMove(state.game, 'easy', rng);
        state = applyFloorMove(state, move, rng);
      }
      expect(state.game.outcome).not.toBeNull();
    }
  });
});
