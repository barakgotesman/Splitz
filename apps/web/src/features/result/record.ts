import type { MatchEntry, MatchResult } from '../../storage';
import { recordMatch } from '../../storage';
import type { ResultState } from '../game';

/**
 * Turns a finished vs-computer match into a scoreboard entry. The human always sits in seat p1.
 * @param state - The result handed over by the Game screen.
 * @param now - Time the entry is stamped with.
 * @returns The entry, or null for 2-player matches, which are never recorded.
 */
export function buildMatchEntry(state: ResultState, now: Date): MatchEntry | null {
  if (state.config.mode !== 'cpu') return null;
  const { winner, p1, p2 } = state.outcome;
  const result: MatchResult = winner === 'draw' ? 'draw' : winner === 'p1' ? 'win' : 'loss';
  return {
    id: `cpu-${state.seed}`,
    date: now.toISOString(),
    difficulty: state.config.difficulty,
    board: state.board,
    modifier: state.modifier,
    score: { you: p1, computer: p2 },
    result,
  };
}

/**
 * Saves a finished match to the scoreboard when it is a vs-computer match. Safe to call again for
 * the same match: the storage ignores a match id it already has.
 * @param state - The result handed over by the Game screen.
 * @returns True when the match is a vs-computer match (recorded now or before).
 */
export function recordResult(state: ResultState): boolean {
  const entry = buildMatchEntry(state, new Date());
  if (!entry) return false;
  recordMatch(entry);
  return true;
}
