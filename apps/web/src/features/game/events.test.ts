import { createMatch, createRng, legalMoves, play, viewFor } from '@splitz/shared';
import type { Match } from '@splitz/shared';
import { describe, expect, it } from 'vitest';
import { diffEvents, pickNotice } from './events';
import { handoverRequired } from './seating';
import { phaseKey } from './useGameController';
import { resolveGame } from './gameSetup';
import { buildScene, floorTurnsLeft, scoresOf } from './viewModel';
import { IDLE } from './interaction';

const rng = createRng(3);

/**
 * Plays the first legal move for a seat.
 * @param match - Current match.
 * @param seat - Seat to move.
 * @returns The next match.
 */
function first(match: Match, seat: 'p1' | 'p2'): Match {
  const move = legalMoves(match, seat)[0];
  if (!move) throw new Error('no move');
  return play(match, seat, { type: 'move', move }, rng);
}

describe('diffEvents', () => {
  it('reports a played card', () => {
    const before = createMatch('power-cards', 'open-floor');
    const after = play(before, 'p1', { type: 'card', play: { card: 'double' } }, rng);
    expect(pickNotice(diffEvents(before, after))).toEqual({ type: 'card', player: 'p1', card: 'double' });
  });

  it('reports a Secret Moves reveal once both have chosen', () => {
    const start = createMatch('secret-moves', 'open-floor');
    const mid = first(start, 'p1');
    expect(diffEvents(start, mid)).toEqual([]);
    const done = first(mid, 'p2');
    expect(pickNotice(diffEvents(mid, done))?.type).toBe('reveal');
  });

  it('reports the floor warning and shift on the right moves', () => {
    let match = createMatch('shifting-floor', 'open-floor');
    const types: string[] = [];
    for (let i = 0; i < 6; i++) {
      const before = match;
      match = first(match, i % 2 === 0 ? 'p1' : 'p2');
      types.push(...diffEvents(before, match).map((e) => e.type));
    }
    expect(types).toContain('floor-warning');
    expect(types).toContain('floor-shift');
  });

  it('is empty for an ordinary move', () => {
    const before = createMatch('none', 'open-floor');
    expect(diffEvents(before, first(before, 'p1'))).toEqual([]);
  });
});

describe('seating', () => {
  const cpuGame = resolveGame({ mode: 'cpu', blob: 'goop', difficulty: 'easy', board: 'open-floor', modifier: 'fog' }, 1);
  const hotSeat = resolveGame(
    { mode: '2p', names: { p1: 'A', p2: 'B' }, blobs: { p1: 'goop', p2: 'blaze' }, board: 'open-floor', modifier: 'fog' },
    1,
  );

  it('needs a hand-over only for same-device games with hidden information', () => {
    expect(handoverRequired(cpuGame, null, 'p1')).toBe(false);
    expect(handoverRequired(hotSeat, null, 'p1')).toBe(true);
    expect(handoverRequired(hotSeat, 'p1', 'p1')).toBe(false);
    expect(handoverRequired(hotSeat, 'p1', 'p2')).toBe(true);
    expect(handoverRequired({ ...hotSeat, modifier: 'power-cards' }, null, 'p1')).toBe(false);
  });

  it('changes the phase key when the seat has a new decision', () => {
    const a = createMatch('power-cards', 'open-floor');
    const b = play(a, 'p1', { type: 'card', play: { card: 'double' } }, rng);
    expect(phaseKey(a)).not.toBe(phaseKey(b));
    const s = createMatch('secret-moves', 'open-floor');
    expect(phaseKey(s)).toBe(phaseKey(first(s, 'p1')));
    expect(phaseKey(s)).not.toBe(phaseKey(first(first(s, 'p1'), 'p2')));
  });
});

describe('view model', () => {
  it('hides the opponent score in Fog and never draws the opponent hidden squares as pieces', () => {
    const match = createMatch('fog', 'open-floor');
    const view = viewFor(match, 'p1');
    expect(scoresOf(view)).toEqual({ p1: 2, p2: null });
    const scene = buildScene({
      view,
      viewer: 'p1',
      blobs: { p1: 'goop', p2: 'blaze' },
      match,
      legal: legalMoves(match, 'p1'),
      interaction: IDLE,
      showReveal: false,
    });
    expect(scene.cells.filter((c) => c.terrain === 'fog').length).toBeGreaterThan(0);
    expect(scene.cells.filter((c) => c.piece?.blob === 'blaze')).toHaveLength(0);
  });

  it('counts the turns before the floor shifts', () => {
    expect(floorTurnsLeft(0)).toBe(6);
    expect(floorTurnsLeft(5)).toBe(1);
    expect(floorTurnsLeft(6)).toBe(6);
  });
});
