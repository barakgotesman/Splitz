import type { Player } from '@splitz/shared';
import type { TranslationKey } from '../../i18n';
import { resolveGame } from '../game/gameSetup';
import type { ResultState } from '../game';
import { seatLabels } from '../game/labels';
import type { Translate } from '../game/labels';

/** Look of the banner: win is gold, lose is red, draw neutral. */
export type ResultTone = 'win' | 'lose' | 'draw';

/** One score card. */
export interface SeatView {
  readonly seat: Player;
  /** Label text. When `typed` it is a player-typed name the screen wraps in `<bdi>`. */
  readonly label: string;
  readonly typed: boolean;
  readonly score: number;
  readonly winner: boolean;
}

/** Texts and facts the Result screen shows. */
export interface ResultView {
  readonly tone: ResultTone;
  readonly title: string;
  readonly subtitle: string;
  /** One score card per seat, in seat order. */
  readonly seats: readonly SeatView[];
}

/**
 * Builds the texts of the Result screen. The computer's blob is not carried in the router state,
 * so it is recovered by resolving the setup again with the match seed (same seed, same pick).
 * @param state - The validated result state.
 * @param t - Translate function.
 * @returns The view model.
 */
export function buildResultView(state: ResultState, t: Translate): ResultView {
  const game = resolveGame(state.config, state.seed);
  const { winner, p1, p2 } = state.outcome;
  const labels = { p1: seatLabels(game, 'p1', t), p2: seatLabels(game, 'p2', t) };

  let tone: ResultTone = 'draw';
  let title: string = t('result.title.draw');
  let subtitle: string = t('result.sub.draw');
  if (winner !== 'draw') {
    if (state.config.mode === 'cpu') {
      tone = winner === 'p1' ? 'win' : 'lose';
      title = t(winner === 'p1' ? 'result.title.win' : 'result.title.lose');
      const key: TranslationKey = winner === 'p1' ? 'result.sub.win' : 'result.sub.lose';
      subtitle = t(key, { name: labels[winner].title });
    } else {
      tone = 'win';
      title = t('result.title.winner', { name: labels[winner].sentence });
      subtitle = t('result.sub.win', { name: labels[winner].sentence });
    }
  }

  /**
   * Builds one score card.
   * @param seat - Which seat.
   * @param score - Final piece count.
   * @returns The card data.
   */
  const seatView = (seat: Player, score: number): SeatView => {
    const l = labels[seat];
    return {
      seat,
      label: l.typed ? l.title : `${l.role} (${l.title})`,
      typed: l.typed,
      score,
      winner: winner === seat,
    };
  };
  return { tone, title, subtitle, seats: [seatView('p1', p1), seatView('p2', p2)] };
}
