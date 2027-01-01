import { useRef } from 'react';
import type { ReactNode } from 'react';
import type { RoomSnapshot } from '@splitz/shared';
import { BlobIcon, Icon } from '../../components';
import { useI18n } from '../../i18n';
import { usePop } from '../../motion';
import { LOBBY_CONFIG } from './config';

/**
 * One seat row. When the seat gets a player (someone joined) the row pulses once; a seat that is
 * already taken when the screen opens does not.
 * @param props - Component props.
 * @param props.seat - Which seat.
 * @param props.occupied - Whether a player sits there.
 * @param props.className - Classes of the row.
 * @param props.children - The row content.
 * @returns The list item element.
 */
function SeatItem({ seat, occupied, className, children }: { seat: string; occupied: boolean; className: string; children: ReactNode }) {
  const ref = useRef<HTMLLIElement | null>(null);
  usePop(ref, occupied, { when: Boolean, scale: 1.05 });
  return (
    <li ref={ref} data-testid={`seat-${seat}`} data-stagger className={className}>
      {children}
    </li>
  );
}

/**
 * The two seats of the room as in the Stitch lobby: a filled card per player (name in `<bdi>`, host
 * badge, connected or reconnecting) and a dashed "waiting" card for an empty seat.
 * @param props - Component props.
 * @param props.snapshot - The room.
 * @returns The player list section.
 */
export function PlayerList({ snapshot }: { snapshot: RoomSnapshot }) {
  const { t } = useI18n();
  return (
    <section aria-labelledby="players-title" className="flex flex-col gap-gutter-sm">
      <h2 id="players-title" className="font-title text-title-md text-on-surface">
        {t('lobby.players.title', { n: snapshot.players.length, total: LOBBY_CONFIG.seats })}
      </h2>
      <ul className="flex flex-col gap-gutter-sm">
        {(['p1', 'p2'] as const).map((seat) => {
          const player = snapshot.players.find((p) => p.player === seat);
          if (!player) {
            return (
              <SeatItem
                key={seat}
                seat={seat}
                occupied={false}
                className="p-gutter-md bg-surface-container border-2 border-dashed border-outline rounded-md flex items-center justify-between"
              >
                <span className="flex items-center gap-gutter-sm">
                  <Icon name="hourglass_top" className="text-on-surface-variant" />
                  <span className="font-body text-body-md text-on-surface-variant">{t('lobby.player.waiting')}</span>
                </span>
                <span className="font-label text-label-sm text-on-surface-variant">{seat === 'p1' ? 'P1' : 'P2'}</span>
              </SeatItem>
            );
          }
          const you = snapshot.you.player === seat;
          return (
            <SeatItem
              key={seat}
              seat={seat}
              occupied
              className={`p-gutter-md bg-surface-container-lowest border-2 rounded-md shadow-lip-sm flex items-center justify-between gap-gutter-sm ${
                seat === 'p1' ? 'border-primary' : 'border-secondary'
              }`}
            >
              <span className="flex items-center gap-gutter-sm min-w-0">
                <BlobIcon blob={player.blob} size={32} />
                <span className="flex flex-col min-w-0">
                  <span className="font-title text-title-md text-on-surface truncate">
                    <bdi>{player.name}</bdi>
                    {you && <span className="font-label text-label-sm text-on-surface-variant"> ({t('lobby.player.you')})</span>}
                  </span>
                  <span
                    className={`font-label text-label-sm inline-flex items-center gap-gutter-xs ${
                      player.connected ? 'text-primary' : 'text-error'
                    }`}
                  >
                    <Icon name={player.connected ? 'wifi' : 'wifi_off'} className="text-label-sm" />
                    {player.connected ? t('lobby.player.connected') : t('lobby.player.reconnecting')}
                  </span>
                </span>
              </span>
              <span className="flex items-center gap-gutter-xs shrink-0">
                {player.isHost && (
                  <span className="px-gutter-sm py-1 bg-tertiary-container text-on-tertiary-container border border-outline rounded font-label text-label-sm">
                    {t('lobby.player.host')}
                  </span>
                )}
                <span className="px-gutter-sm py-1 bg-surface-container text-primary border border-primary rounded font-label text-label-sm">
                  {seat === 'p1' ? 'P1' : 'P2'}
                </span>
              </span>
            </SeatItem>
          );
        })}
      </ul>
    </section>
  );
}
