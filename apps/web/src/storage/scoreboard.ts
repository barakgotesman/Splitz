import { z } from 'zod';
import type { BoardId, Difficulty, ModifierId } from '@splitz/shared';
import { readJson, removeKey, writeJson } from './storage';

const SCOREBOARD_KEY = 'splitz.scoreboard';
/** Bump when the stored shape changes; data of another version is dropped. */
const SCOREBOARD_VERSION = 1;

/** How many recent matches are kept. */
export const MAX_RECENT_MATCHES = 20;

/** How a vs-computer match ended, from the human's point of view. */
export type MatchResult = 'win' | 'loss' | 'draw';

/** Wins, losses and draws against one difficulty. */
export interface DifficultyTotals {
  readonly wins: number;
  readonly losses: number;
  readonly draws: number;
}

/** One finished vs-computer match. */
export interface MatchEntry {
  /** Identifies the match, so the same match is never recorded twice. */
  readonly id: string;
  /** When it ended, as an ISO date string. */
  readonly date: string;
  readonly difficulty: Difficulty;
  readonly board: BoardId;
  readonly modifier: ModifierId;
  readonly score: { readonly you: number; readonly computer: number };
  readonly result: MatchResult;
}

/** Everything the Scoreboard screen shows. */
export interface Scoreboard {
  readonly totals: Readonly<Record<Difficulty, DifficultyTotals>>;
  /** Newest first, at most `MAX_RECENT_MATCHES`. */
  readonly matches: readonly MatchEntry[];
  /** Id of the last recorded match; survives the recent list being trimmed. */
  readonly lastMatchId: string | null;
}

const count = z.number().int().nonnegative();
const totalsSchema = z.object({ wins: count, losses: count, draws: count });

const scoreboardSchema = z.object({
  version: z.literal(SCOREBOARD_VERSION),
  totals: z.object({ easy: totalsSchema, medium: totalsSchema, hard: totalsSchema }),
  matches: z
    .array(
      z.object({
        id: z.string().min(1),
        date: z.string().min(1),
        difficulty: z.enum(['easy', 'medium', 'hard']),
        board: z.enum(['open-floor', 'four-pillars', 'the-cross', 'diamond', 'gates']),
        modifier: z.enum(['none', 'secret-moves', 'shifting-floor', 'power-cards', 'fog']),
        score: z.object({ you: count, computer: count }),
        result: z.enum(['win', 'loss', 'draw']),
      }),
    )
    .max(MAX_RECENT_MATCHES),
  lastMatchId: z.string().nullable(),
});

const EMPTY_TOTALS: DifficultyTotals = { wins: 0, losses: 0, draws: 0 };

/**
 * Builds an empty scoreboard.
 * @returns A scoreboard with no results.
 */
export function emptyScoreboard(): Scoreboard {
  return {
    totals: { easy: EMPTY_TOTALS, medium: EMPTY_TOTALS, hard: EMPTY_TOTALS },
    matches: [],
    lastMatchId: null,
  };
}

/**
 * Loads the scoreboard. Missing, corrupt or old-version data gives an empty scoreboard.
 * @returns The saved scoreboard, or an empty one.
 */
export function loadScoreboard(): Scoreboard {
  const stored = readJson('local', SCOREBOARD_KEY, scoreboardSchema, null);
  if (!stored) return emptyScoreboard();
  return { totals: stored.totals, matches: stored.matches, lastMatchId: stored.lastMatchId };
}

/**
 * Records a finished vs-computer match: adds it to the totals and the recent list (newest first,
 * trimmed to 20). A match whose id was already recorded is ignored, so refreshes and repeated
 * effects cannot count it twice. Callers must only pass vs-computer matches.
 * @param entry - The finished match.
 * @returns The scoreboard after recording.
 */
export function recordMatch(entry: MatchEntry): Scoreboard {
  const current = loadScoreboard();
  if (current.lastMatchId === entry.id || current.matches.some((m) => m.id === entry.id)) return current;
  const before = current.totals[entry.difficulty];
  const after: DifficultyTotals = {
    wins: before.wins + (entry.result === 'win' ? 1 : 0),
    losses: before.losses + (entry.result === 'loss' ? 1 : 0),
    draws: before.draws + (entry.result === 'draw' ? 1 : 0),
  };
  const next: Scoreboard = {
    totals: { ...current.totals, [entry.difficulty]: after },
    matches: [entry, ...current.matches].slice(0, MAX_RECENT_MATCHES),
    lastMatchId: entry.id,
  };
  writeJson('local', SCOREBOARD_KEY, {
    version: SCOREBOARD_VERSION,
    totals: next.totals,
    matches: next.matches,
    lastMatchId: next.lastMatchId,
  });
  return next;
}

/**
 * Deletes every saved result.
 * @returns Nothing.
 */
export function clearScoreboard(): void {
  removeKey('local', SCOREBOARD_KEY);
}
