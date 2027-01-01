import type { Player } from '@splitz/shared';
import type { I18nValue, TranslationKey } from '../../i18n';
import { BLOB_KEYS } from '../setup';
import { coordLabel } from './viewModel';
import type { GameEvent } from './events';
import type { ResolvedGame } from './types';

/** The translate function, as the i18n provider offers it. */
export type Translate = I18nValue['t'];

/** Unicode isolates: keep a name typed in one script from reordering the text around it. */
const ISOLATE_START = '⁨';
const ISOLATE_END = '⁩';

/**
 * Wraps a player-typed name so it cannot disturb the direction of the sentence it is put in.
 * (In JSX a name is wrapped in `<bdi>`; inside a translated sentence isolates do the same job.)
 * @param name - The name.
 * @returns The name between direction isolates.
 */
export function isolate(name: string): string {
  return `${ISOLATE_START}${name}${ISOLATE_END}`;
}

/** The part of a game the labels need: who sits where. Online matches provide just this. */
export type SeatedGame = Pick<ResolvedGame, 'seats'>;

/** Texts that label one seat. */
export interface SeatLabels {
  /** Small label, for example YOU or PLAYER 2. */
  readonly role: string;
  /** Main title: the blob's name, or the name the player typed. */
  readonly title: string;
  /** True when `title` was typed by a player and must be wrapped in `<bdi>`. */
  readonly typed: boolean;
  /** How a sentence refers to the seat: You, Computer or the typed name (isolated). */
  readonly sentence: string;
}

/**
 * Builds the labels of a seat from the game setup.
 * @param game - The resolved game.
 * @param seat - Which seat.
 * @param t - Translate function.
 * @returns The labels.
 */
export function seatLabels(game: SeatedGame, seat: Player, t: Translate): SeatLabels {
  const info = game.seats[seat];
  if (info.name !== null) {
    return {
      role: t(seat === 'p1' ? 'game.role.p1' : 'game.role.p2'),
      title: info.name,
      typed: true,
      sentence: isolate(info.name),
    };
  }
  const blobName = t(BLOB_KEYS[info.blob].name);
  return {
    role: t(info.kind === 'cpu' ? 'game.role.cpu' : 'game.role.you'),
    title: blobName,
    typed: false,
    sentence: t(info.kind === 'cpu' ? 'game.name.cpu' : 'game.name.you'),
  };
}

/** A translated message: key plus values to fill in. */
export interface Message {
  readonly key: TranslationKey;
  readonly params?: Readonly<Record<string, string | number>>;
}

/**
 * Describes a game event as a message for the notice banner and screen readers.
 * @param event - The event.
 * @param game - The resolved game, for names.
 * @param t - Translate function.
 * @returns The message to translate.
 */
export function noticeMessage(event: GameEvent, game: SeatedGame, t: Translate): Message {
  /**
   * How a sentence names a seat.
   * @param seat - The seat.
   * @returns You, the computer, or the typed name.
   */
  const name = (seat: Player): string => seatLabels(game, seat, t).sentence;
  switch (event.type) {
    case 'pass':
      return { key: 'game.notice.pass', params: { name: name(event.player) } };
    case 'floor-warning':
      return { key: 'game.notice.floorWarning' };
    case 'floor-shift':
      return { key: 'game.notice.floorShift' };
    case 'card':
      return {
        key: 'game.notice.card',
        params: { name: name(event.player), card: t(`game.card.${event.card}`) },
      };
    case 'reveal': {
      const { p1, p2 } = event.moves;
      if (event.collision) return { key: 'game.notice.revealCollision', params: { at: coordLabel(event.collision) } };
      /**
       * Names the square a move went to.
       * @param move - A revealed move, or null.
       * @returns The square, or a no-move text.
       */
      const where = (move: typeof p1): string => (move ? coordLabel(move.to) : t('game.notice.noMove'));
      return {
        key: 'game.notice.reveal',
        params: { p1: name('p1'), a: where(p1), p2: name('p2'), b: where(p2) },
      };
    }
  }
}
