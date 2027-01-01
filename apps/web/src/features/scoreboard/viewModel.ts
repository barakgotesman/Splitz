import type { Difficulty } from '@splitz/shared';
import type { TranslationKey } from '../../i18n';
import type { Lang, MatchResult, Scoreboard } from '../../storage';
import { BOARD_KEYS, DIFFICULTY_KEYS, MODIFIER_KEYS } from '../setup';
import { SCOREBOARD_CONFIG } from './config';

/** Translate function with optional parameters. */
export type Translate = (key: TranslationKey, params?: Readonly<Record<string, string | number>>) => string;

/** One difficulty card. */
export interface TotalsView {
  readonly difficulty: Difficulty;
  readonly label: string;
  readonly record: string;
  readonly games: number;
}

/** One row of the recent matches list. */
export interface MatchRowView {
  readonly id: string;
  readonly title: string;
  /** Modifier and board, e.g. "Fog . Gates". */
  readonly detail: string;
  readonly date: string;
  readonly score: string;
  readonly scoreLabel: string;
  readonly result: MatchResult;
  readonly resultLabel: string;
}

/** Everything the Scoreboard screen shows. */
export interface ScoreboardView {
  readonly empty: boolean;
  readonly totals: readonly TotalsView[];
  readonly overall: { readonly record: string; readonly winRate: string; readonly games: number };
  readonly matches: readonly MatchRowView[];
}

const RESULT_KEYS: Readonly<Record<MatchResult, TranslationKey>> = {
  win: 'scoreboard.result.win',
  loss: 'scoreboard.result.loss',
  draw: 'scoreboard.result.draw',
};

/**
 * Formats a win rate as a whole percent.
 * @param wins - Matches won.
 * @param games - Matches played.
 * @returns "67%", or a dash when nothing was played.
 */
export function formatWinRate(wins: number, games: number): string {
  return games === 0 ? '-' : `${Math.round((wins / games) * 100)}%`;
}

/**
 * Formats an ISO date for the current language. An unreadable date gives an empty string.
 * @param iso - ISO date string.
 * @param lang - Current language.
 * @returns The short date and time.
 */
export function formatMatchDate(iso: string, lang: Lang): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat(SCOREBOARD_CONFIG.dateLocales[lang], { dateStyle: 'medium', timeStyle: 'short' }).format(date);
}

/**
 * Builds the texts and numbers of the Scoreboard screen from the stored data.
 * @param board - The loaded scoreboard.
 * @param t - Translate function.
 * @param lang - Current language, for dates.
 * @returns The view model.
 */
export function buildScoreboardView(board: Scoreboard, t: Translate, lang: Lang): ScoreboardView {
  /**
   * Formats a wins-losses-draws record.
   * @param w - Wins.
   * @param l - Losses.
   * @param d - Draws.
   * @returns The record text.
   */
  const record = (w: number, l: number, d: number): string => t('scoreboard.record', { w, l, d });
  const totals = SCOREBOARD_CONFIG.difficulties.map((difficulty): TotalsView => {
    const { wins, losses, draws } = board.totals[difficulty];
    return {
      difficulty,
      label: t(DIFFICULTY_KEYS[difficulty]),
      record: record(wins, losses, draws),
      games: wins + losses + draws,
    };
  });
  /**
   * Adds one result kind over all difficulties.
   * @param pick - Which count to add.
   * @returns The sum.
   */
  const sum = (pick: 'wins' | 'losses' | 'draws'): number =>
    SCOREBOARD_CONFIG.difficulties.reduce((acc, d) => acc + board.totals[d][pick], 0);
  const [wins, losses, draws] = [sum('wins'), sum('losses'), sum('draws')];
  const games = wins + losses + draws;

  const matches = board.matches.map(
    (m): MatchRowView => ({
      id: m.id,
      title: t('scoreboard.match.vsCpu', { difficulty: t(DIFFICULTY_KEYS[m.difficulty]) }),
      detail: `${t(MODIFIER_KEYS[m.modifier])} • ${t(BOARD_KEYS[m.board])}`,
      date: formatMatchDate(m.date, lang),
      score: `${m.score.you}-${m.score.computer}`,
      scoreLabel: t('scoreboard.match.score', { you: m.score.you, computer: m.score.computer }),
      result: m.result,
      resultLabel: t(RESULT_KEYS[m.result]),
    }),
  );

  return {
    empty: games === 0 && matches.length === 0,
    totals,
    overall: { record: record(wins, losses, draws), winRate: formatWinRate(wins, games), games },
    matches,
  };
}
