import type { ModifierId, Player, RoomSnapshot } from '@splitz/shared';
import type { Translate } from '../game/labels';
import { seatLabels } from '../game/labels';
import type { Scores } from '../game/viewModel';
import { onlineSeats } from './onlineView';

/** Look of the banner: win is gold, lose is red, draw neutral. */
export type ResultTone = 'win' | 'lose' | 'draw';

/** One score card. */
export interface OnlineSeatResult {
  readonly seat: Player;
  /** The player's typed name; the screen wraps it in `<bdi>`. */
  readonly label: string;
  /** Final piece count, or null when this player cannot know it (Fog after a forfeit). */
  readonly score: number | null;
  readonly winner: boolean;
}

/** Texts and facts of the online result screen. */
export interface OnlineResultView {
  readonly tone: ResultTone;
  readonly title: string;
  readonly subtitle: string;
  readonly modifier: ModifierId;
  readonly seats: readonly OnlineSeatResult[];
}

/**
 * Builds the result of a finished online match from the server's verdict.
 * @param snapshot - A finished room (`result` is set).
 * @param scores - Final piece counts from the view.
 * @param t - Translate function.
 * @returns The view model.
 */
export function buildOnlineResult(snapshot: RoomSnapshot, scores: Scores, t: Translate): OnlineResultView {
  const seated = onlineSeats(snapshot, t);
  const labels = { p1: seatLabels(seated, 'p1', t), p2: seatLabels(seated, 'p2', t) };
  const result = snapshot.result;
  const winner = result?.winner ?? 'draw';
  const me = snapshot.you.player;

  let tone: ResultTone = 'draw';
  let title: string = t('result.title.draw');
  let subtitle: string = t('result.sub.draw');
  if (winner !== 'draw') {
    tone = winner === me ? 'win' : 'lose';
    title = t(winner === me ? 'result.title.win' : 'result.title.lose');
    subtitle = t(winner === me ? 'result.sub.win' : 'result.sub.lose', { name: labels[winner].sentence });
  }
  if (result?.reason === 'forfeit') subtitle = t('online.game.result.forfeit');
  if (result?.reason === 'timeout') subtitle = t(winner === me ? 'online.game.result.timeout' : 'online.game.result.timeoutYou');

  return {
    tone,
    title,
    subtitle,
    modifier: snapshot.view?.modifier ?? 'none',
    seats: (['p1', 'p2'] as const).map((seat) => ({
      seat,
      label: labels[seat].title,
      score: scores[seat],
      winner: winner === seat,
    })),
  };
}
