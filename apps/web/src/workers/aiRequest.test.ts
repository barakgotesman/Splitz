import { actingPlayers, createMatch, legalMoves, play, createRng } from '@splitz/shared';
import type { ModifierId } from '@splitz/shared';
import { describe, expect, it } from 'vitest';
import { answerAiRequest, computeAiAction } from './aiRequest';

const MODIFIERS: readonly ModifierId[] = ['none', 'secret-moves', 'shifting-floor', 'power-cards', 'fog'];

describe('computeAiAction', () => {
  it.each(MODIFIERS)('returns a playable action for %s', (modifier) => {
    const match = createMatch(modifier, 'open-floor');
    // Player 1 moves first in every modifier except Secret Moves, where both choose.
    const player = actingPlayers(match)[0];
    expect(player).toBeDefined();
    if (!player) return;
    const action = computeAiAction({ id: 1, match, player, difficulty: 'easy', seed: 3 });
    expect(() => play(match, player, action, createRng(1))).not.toThrow();
  });

  it('only plays legal moves', () => {
    const match = createMatch('none', 'gates');
    const action = computeAiAction({ id: 1, match, player: 'p1', difficulty: 'medium', seed: 9 });
    expect(action.type).toBe('move');
    if (action.type === 'move') {
      expect(legalMoves(match, 'p1').some((m) => JSON.stringify(m) === JSON.stringify(action.move))).toBe(true);
    }
  });
});

describe('answerAiRequest', () => {
  it('turns a failure into an error reply instead of throwing', () => {
    const match = createMatch('none', 'open-floor');
    const reply = answerAiRequest({ id: 7, match, player: 'p2', difficulty: 'easy', seed: 1 });
    expect(reply).toMatchObject({ id: 7, ok: false });
  });

  it('echoes the id of a successful request', () => {
    const match = createMatch('none', 'open-floor');
    expect(answerAiRequest({ id: 4, match, player: 'p1', difficulty: 'easy', seed: 1 })).toMatchObject({ id: 4, ok: true });
  });
});
