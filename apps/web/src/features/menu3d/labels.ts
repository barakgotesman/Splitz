import type { RoomLabels } from '../../rendering/room';
import type { TranslationKey } from '../../i18n';

/** A translate function, as `useI18n` provides it. */
type Translate = (key: TranslationKey, params?: Readonly<Record<string, string | number>>) => string;

/**
 * Collects every string the room draws from the locale files. The renderer has no text of its own.
 * @param t - The translate function of the current language.
 * @returns The strings for signs, marquee and screen.
 */
export function buildRoomLabels(t: Translate): RoomLabels {
  return {
    marquee: t('app.name'),
    signArcade: t('room.sign.arcade'),
    signPlay: t('room.sign.play'),
    signHiScore: t('room.sign.hiScore'),
    attract: t('room.screen.attract'),
    insertCoin: t('room.screen.insertCoin'),
    loading: t('room.screen.loading'),
    ready: t('room.screen.ready'),
  };
}
