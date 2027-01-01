import { MACHINE_IDS } from '../../rendering/room';
import type { MachineId, RoomLabels } from '../../rendering/room';
import type { TranslationKey } from '../../i18n';
import { DESTINATIONS } from './destinations';

/** A translate function, as `useI18n` provides it. */
type Translate = (key: TranslationKey, params?: Readonly<Record<string, string | number>>) => string;

/**
 * Collects every string the room draws from the locale files. The renderer has no text of its own.
 * @param t - The translate function of the current language.
 * @returns The strings for the marquees and the screens.
 */
export function buildRoomLabels(t: Translate): RoomLabels {
  const machines = {} as Record<MachineId, string>;
  for (const id of MACHINE_IDS) machines[id] = t(DESTINATIONS[id].destKey);
  return {
    marquee: t('app.name'),
    machines,
    attract: t('room.screen.attract'),
    insertCoin: t('room.screen.insertCoin'),
    loading: t('room.screen.loading'),
    ready: t('room.screen.ready'),
  };
}
