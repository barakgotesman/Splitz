import { ONLINE_ERROR_KEYS } from '../../api-client';
import { Icon } from '../../components';
import { useI18n } from '../../i18n';
import { EMOTES, EMOTE_ICONS, EMOTE_KEYS } from './config';
import type { EmotePanel } from './useEmotePanel';
import type { RoomSnapshot } from '@splitz/shared';

/** Props for `EmoteBar`. */
export interface EmoteBarProps {
  readonly panel: EmotePanel;
  /** The room, to put names on received emotes. */
  readonly snapshot: RoomSnapshot;
  /** Leave out the received emotes (the screen shows them elsewhere). */
  readonly hideReceived?: boolean;
}

/**
 * The emotes received from the players, each with the sender's name, in a polite live region so
 * screen readers hear them too.
 * @param props - Component props.
 * @param props.panel - State from `useEmotePanel`.
 * @param props.snapshot - The room, for names.
 * @returns The live region.
 */
export function ReceivedEmotes({ panel, snapshot }: EmoteBarProps) {
  const { t } = useI18n();
  /**
   * Finds the name of a seat.
   * @param seat - The seat.
   * @returns The player's name, or an empty string for an empty seat.
   */
  const nameOf = (seat: 'p1' | 'p2'): string => snapshot.players.find((p) => p.player === seat)?.name ?? '';
  return (
    <div role="status" aria-live="polite" className="flex flex-wrap gap-gutter-xs min-h-[32px]" data-testid="emotes-received">
      {panel.shown.map((item) => (
        <span
          key={item.id}
          className="inline-flex items-center gap-gutter-xs bg-tertiary-container text-on-tertiary-container border-2 border-outline rounded px-gutter-sm py-gutter-xs font-label text-label-sm shadow-lip-xs"
        >
          <Icon name={EMOTE_ICONS[item.emote]} className="text-title-md" />
          <span>
            <bdi>{nameOf(item.from)}</bdi>: {t(EMOTE_KEYS[item.emote])}
          </span>
        </span>
      ))}
    </div>
  );
}

/**
 * The six fixed emotes as buttons, a hint while they cool down, and the emotes received. Received
 * ones sit in a polite live region so screen readers hear them too.
 * @param props - Component props.
 * @param props.panel - State from `useEmotePanel`.
 * @param props.snapshot - The room, for names.
 * @param props.hideReceived - Leave out the received emotes.
 * @returns The emote area.
 */
export function EmoteBar({ panel, snapshot, hideReceived = false }: EmoteBarProps) {
  const { t } = useI18n();
  const hint = panel.error
    ? t(ONLINE_ERROR_KEYS[panel.error])
    : panel.cooling
      ? t('lobby.emotes.cooldown')
      : t('lobby.emotes.hint');

  return (
    <section aria-labelledby="emotes-title" className="flex flex-col gap-gutter-sm">
      <h2 id="emotes-title" className="font-title text-title-md text-on-surface">
        {t('lobby.emotes.title')}
      </h2>
      {!hideReceived && <ReceivedEmotes panel={panel} snapshot={snapshot} />}
      <div className="grid grid-cols-3 gap-gutter-sm">
        {EMOTES.map((emote) => (
          <button
            key={emote}
            type="button"
            disabled={panel.cooling}
            onClick={() => panel.send(emote)}
            className="min-h-[48px] px-gutter-xs py-gutter-xs bg-surface-container-lowest text-on-surface border-2 border-outline rounded shadow-lip-xs flex flex-col items-center justify-center gap-[2px] cursor-pointer hover:bg-surface-container-high active:translate-y-[2px] active:shadow-none disabled:opacity-50 disabled:cursor-not-allowed disabled:shadow-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <Icon name={EMOTE_ICONS[emote]} className="text-title-md text-tertiary" />
            <span className="font-label text-label-sm">{t(EMOTE_KEYS[emote])}</span>
          </button>
        ))}
      </div>
      <p className={`font-label text-label-sm ${panel.error ? 'text-error' : 'text-on-surface-variant'}`}>{hint}</p>
    </section>
  );
}
