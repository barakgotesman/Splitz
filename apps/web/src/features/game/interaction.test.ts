import { createMatch, legalMoves, play, createRng } from '@splitz/shared';
import { describe, expect, it } from 'vitest';
import { IDLE, findMove, resolveTap } from './interaction';
import type { Interaction } from './interaction';

const rng = createRng(1);

describe('resolveTap (regular game)', () => {
  const match = createMatch('none', 'open-floor');

  it('selects an own piece that can move', () => {
    const result = resolveTap(match, 'p1', IDLE, { row: 0, col: 0 });
    expect(result.interaction.selected).toEqual({ row: 0, col: 0 });
    expect(result.action).toBeNull();
  });

  it('ignores enemy pieces and empty squares when nothing is selected', () => {
    expect(resolveTap(match, 'p1', IDLE, { row: 0, col: 6 })).toEqual({ interaction: IDLE, action: null });
    expect(resolveTap(match, 'p1', IDLE, { row: 3, col: 3 })).toEqual({ interaction: IDLE, action: null });
  });

  it('plays a split to an adjacent empty square and a jump to a distance-2 square', () => {
    const selected: Interaction = { ...IDLE, selected: { row: 0, col: 0 } };
    const split = resolveTap(match, 'p1', selected, { row: 1, col: 1 });
    expect(split.action).toEqual({ type: 'move', move: { from: { row: 0, col: 0 }, to: { row: 1, col: 1 } } });
    expect(split.interaction).toEqual(IDLE);
    const jump = resolveTap(match, 'p1', selected, { row: 2, col: 2 });
    expect(jump.action).toEqual({ type: 'move', move: { from: { row: 0, col: 0 }, to: { row: 2, col: 2 } } });
  });

  it('deselects on a second tap and reselects another piece', () => {
    const selected: Interaction = { ...IDLE, selected: { row: 0, col: 0 } };
    expect(resolveTap(match, 'p1', selected, { row: 0, col: 0 }).interaction).toEqual(IDLE);
    expect(resolveTap(match, 'p1', selected, { row: 6, col: 6 }).interaction.selected).toEqual({ row: 6, col: 6 });
  });

  it('does nothing for a seat that is not acting', () => {
    expect(resolveTap(match, 'p2', IDLE, { row: 0, col: 6 })).toEqual({ interaction: IDLE, action: null });
  });
});

describe('resolveTap (Secret Moves)', () => {
  it('remembers the choice instead of playing it, and lets it change', () => {
    const match = createMatch('secret-moves', 'open-floor');
    const selected: Interaction = { ...IDLE, selected: { row: 0, col: 0 } };
    const first = resolveTap(match, 'p1', selected, { row: 1, col: 1 });
    expect(first.action).toBeNull();
    expect(first.interaction.choice).toEqual({ from: { row: 0, col: 0 }, to: { row: 1, col: 1 } });
    const changed = resolveTap(match, 'p1', first.interaction, { row: 0, col: 1 });
    expect(changed.interaction.choice?.to).toEqual({ row: 0, col: 1 });
  });
});

describe('resolveTap (Power Cards)', () => {
  const match = createMatch('power-cards', 'open-floor');

  it('plays Shield on an own piece and Block on an empty square', () => {
    const shield = resolveTap(match, 'p1', { ...IDLE, cardMode: 'shield' }, { row: 0, col: 0 });
    expect(shield.action).toEqual({ type: 'card', play: { card: 'shield', at: { row: 0, col: 0 } } });
    const block = resolveTap(match, 'p1', { ...IDLE, cardMode: 'block' }, { row: 3, col: 3 });
    expect(block.action).toEqual({ type: 'card', play: { card: 'block', at: { row: 3, col: 3 } } });
    expect(block.interaction).toEqual(IDLE);
  });

  it('keeps the card armed when the target is not valid', () => {
    const armed: Interaction = { ...IDLE, cardMode: 'shield' };
    const result = resolveTap(match, 'p1', armed, { row: 3, col: 3 });
    expect(result.action).toBeNull();
    expect(result.interaction).toEqual(armed);
    const wrongBlock = resolveTap(match, 'p1', { ...IDLE, cardMode: 'block' }, { row: 0, col: 0 });
    expect(wrongBlock.action).toBeNull();
  });

  it('produces actions the engine accepts', () => {
    const result = resolveTap(match, 'p1', { ...IDLE, cardMode: 'block' }, { row: 3, col: 3 });
    const { action } = result;
    if (!action) throw new Error('expected an action');
    expect(() => play(match, 'p1', action, rng)).not.toThrow();
  });
});

describe('findMove', () => {
  it('finds only moves the engine lists', () => {
    const match = createMatch('none', 'open-floor');
    const moves = legalMoves(match, 'p1');
    expect(findMove(moves, { row: 0, col: 0 }, { row: 1, col: 1 })).not.toBeNull();
    expect(findMove(moves, { row: 0, col: 0 }, { row: 5, col: 5 })).toBeNull();
  });
});
