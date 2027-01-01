import { describe, expect, it } from 'vitest';
import { buildResultState, gameStartsWithReveal, parseGameConfig, parseResultState, resolveGame } from './gameSetup';
import type { GameConfig } from './types';

const cpu: GameConfig = { mode: 'cpu', blob: 'goop', difficulty: 'hard', board: 'random', modifier: 'random' };
const twoPlayers: GameConfig = {
  mode: '2p',
  names: { p1: 'Dana', p2: 'דנה' },
  blobs: { p1: 'goop', p2: 'poppy' },
  board: 'gates',
  modifier: 'fog',
};

describe('parseGameConfig', () => {
  it('accepts a vs-computer and a 2-player setup', () => {
    expect(parseGameConfig(cpu)).toEqual(cpu);
    expect(parseGameConfig(twoPlayers)).toEqual(twoPlayers);
  });

  it('rejects missing or malformed state', () => {
    expect(parseGameConfig(null)).toBeNull();
    expect(parseGameConfig({ mode: 'cpu' })).toBeNull();
    expect(parseGameConfig({ ...twoPlayers, names: { p1: '', p2: 'x' } })).toBeNull();
    expect(parseGameConfig({ ...twoPlayers, names: { p1: 'x'.repeat(13), p2: 'y' } })).toBeNull();
  });

  it('rejects two players with the same blob', () => {
    expect(parseGameConfig({ ...twoPlayers, blobs: { p1: 'goop', p2: 'goop' } })).toBeNull();
  });
});

describe('resolveGame', () => {
  it('is deterministic for a seed and decides every random pick', () => {
    const a = resolveGame(cpu, 42);
    expect(a).toEqual(resolveGame(cpu, 42));
    expect(a.modifier).not.toBe('none');
    expect(['open-floor', 'four-pillars', 'the-cross', 'diamond', 'gates']).toContain(a.board);
  });

  it('seats the human first and gives the computer a different blob', () => {
    for (let seed = 0; seed < 30; seed++) {
      const game = resolveGame(cpu, seed);
      expect(game.seats.p1).toEqual({ kind: 'human', blob: 'goop', name: null });
      expect(game.seats.p2.kind).toBe('cpu');
      expect(game.seats.p2.blob).not.toBe('goop');
      expect(game.difficulty).toBe('hard');
    }
  });

  it('keeps explicit picks and both names in a 2-player game', () => {
    const game = resolveGame(twoPlayers, 5);
    expect(game).toMatchObject({ board: 'gates', modifier: 'fog', difficulty: null });
    expect(game.seats.p2).toEqual({ kind: 'human', blob: 'poppy', name: 'דנה' });
  });

  it('random never yields the regular game in a 2-player game either', () => {
    for (let seed = 0; seed < 100; seed++) {
      expect(resolveGame({ ...twoPlayers, modifier: 'random' }, seed).modifier).not.toBe('none');
    }
  });

  it('skips the reveal only for the regular game', () => {
    expect(gameStartsWithReveal(resolveGame({ ...cpu, modifier: 'none' }, 1))).toBe(false);
    expect(gameStartsWithReveal(resolveGame({ ...cpu, modifier: 'fog' }, 1))).toBe(true);
  });
});

describe('result state', () => {
  it('carries the config, outcome, modifier and board, and validates on the way back', () => {
    const game = resolveGame(cpu, 7);
    const state = buildResultState(game, { winner: 'p1', p1: 30, p2: 19 });
    expect(state).toEqual({
      config: cpu,
      outcome: { winner: 'p1', p1: 30, p2: 19 },
      modifier: game.modifier,
      board: game.board,
      seed: 7,
    });
    expect(parseResultState(JSON.parse(JSON.stringify(state)))).toEqual(state);
  });

  it('rejects unresolved or broken result state', () => {
    expect(parseResultState(null)).toBeNull();
    expect(parseResultState({ config: cpu, outcome: { winner: 'p1', p1: 1, p2: 0 }, modifier: 'random', board: 'gates', seed: 1 })).toBeNull();
    expect(parseResultState({ config: cpu, outcome: { winner: 'x', p1: 1, p2: 0 }, modifier: 'fog', board: 'gates', seed: 1 })).toBeNull();
  });
});
