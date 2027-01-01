// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { MAX_RECENT_MATCHES, clearScoreboard, loadScoreboard, recordMatch } from './scoreboard';
import type { MatchEntry } from './scoreboard';

/**
 * Builds a match entry with sensible defaults.
 * @param over - Fields to override.
 * @returns The entry.
 */
function entry(over: Partial<MatchEntry> = {}): MatchEntry {
  return {
    id: 'm1',
    date: '2027-01-01T10:00:00.000Z',
    difficulty: 'easy',
    board: 'gates',
    modifier: 'none',
    score: { you: 30, computer: 19 },
    result: 'win',
    ...over,
  };
}

describe('scoreboard storage', () => {
  afterEach(() => localStorage.clear());

  it('starts empty', () => {
    const board = loadScoreboard();
    expect(board.matches).toEqual([]);
    expect(board.totals.hard).toEqual({ wins: 0, losses: 0, draws: 0 });
  });

  it('records a match and keeps totals per difficulty', () => {
    recordMatch(entry({ id: 'a' }));
    recordMatch(entry({ id: 'b', result: 'loss', difficulty: 'hard' }));
    recordMatch(entry({ id: 'c', result: 'draw', difficulty: 'hard' }));
    const board = loadScoreboard();
    expect(board.totals.easy).toEqual({ wins: 1, losses: 0, draws: 0 });
    expect(board.totals.medium).toEqual({ wins: 0, losses: 0, draws: 0 });
    expect(board.totals.hard).toEqual({ wins: 0, losses: 1, draws: 1 });
    expect(board.matches.map((m) => m.id)).toEqual(['c', 'b', 'a']);
  });

  it('ignores a match id it already has', () => {
    recordMatch(entry({ id: 'a' }));
    recordMatch(entry({ id: 'a' }));
    expect(loadScoreboard().matches).toHaveLength(1);
    expect(loadScoreboard().totals.easy.wins).toBe(1);
  });

  it('keeps only the last 20 matches but counts every one in the totals', () => {
    for (let i = 0; i < MAX_RECENT_MATCHES + 5; i++) recordMatch(entry({ id: `m${i}` }));
    const board = loadScoreboard();
    expect(board.matches).toHaveLength(MAX_RECENT_MATCHES);
    expect(board.matches[0]?.id).toBe(`m${MAX_RECENT_MATCHES + 4}`);
    expect(board.totals.easy.wins).toBe(MAX_RECENT_MATCHES + 5);
  });

  it('resets on corrupt data without throwing', () => {
    localStorage.setItem('splitz.scoreboard', '{not json');
    expect(loadScoreboard().matches).toEqual([]);
    localStorage.setItem('splitz.scoreboard', JSON.stringify({ version: 1, totals: 'x' }));
    expect(loadScoreboard().matches).toEqual([]);
    recordMatch(entry());
    expect(loadScoreboard().matches).toHaveLength(1);
  });

  it('resets on a version mismatch', () => {
    recordMatch(entry());
    const stored = JSON.parse(localStorage.getItem('splitz.scoreboard') ?? '{}') as Record<string, unknown>;
    localStorage.setItem('splitz.scoreboard', JSON.stringify({ ...stored, version: 99 }));
    expect(loadScoreboard().matches).toEqual([]);
  });

  it('clears everything', () => {
    recordMatch(entry());
    clearScoreboard();
    expect(loadScoreboard().matches).toEqual([]);
    expect(localStorage.getItem('splitz.scoreboard')).toBeNull();
  });
});
