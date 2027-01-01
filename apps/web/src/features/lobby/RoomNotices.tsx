import { Icon, PageFrame, buttonClasses } from '../../components';
import { useI18n } from '../../i18n';
import type { RoomRouteStatus } from './useRoomRoute';
import { Link } from 'react-router-dom';
import { LOBBY_CONFIG } from './config';

/**
 * A banner for a lost connection. The room stays on screen; the client reconnects on its own and
 * the seat is held for a minute.
 * @returns The banner element.
 */
export function ConnectionBanner() {
  const { t } = useI18n();
  return (
    <div
      role="alert"
      data-testid="connection-banner"
      className="flex items-center gap-gutter-sm bg-error-container text-on-error-container border-2 border-error rounded p-gutter-sm font-label text-label-lg"
    >
      <Icon name="wifi_off" className="text-error shrink-0" />
      <span>{t('lobby.banner.connection')}</span>
    </div>
  );
}

/**
 * What a room screen shows instead of its content while there is no room to draw: the seat is being
 * resumed after a reload, or the room was closed.
 * @param props - Component props.
 * @param props.status - `resuming`, `closed` or `redirecting`.
 * @returns The element.
 */
export function RoomGate({ status }: { status: Exclude<RoomRouteStatus, 'ready'> }) {
  const { t } = useI18n();
  if (status === 'closed') {
    return (
      <PageFrame className="justify-center gap-gutter-lg">
        <section
          role="alert"
          className="bg-surface-container-lowest border-2 border-outline rounded-lg p-gutter-lg shadow-lip flex flex-col gap-gutter-md text-center items-center"
        >
          <Icon name="door_front" className="text-tertiary text-headline-lg" />
          <h1 className="font-headline text-headline-lg-mobile text-tertiary">{t('lobby.closed.title')}</h1>
          <p className="font-body text-body-md text-on-surface">{t('lobby.closed.body')}</p>
          <Link to={LOBBY_CONFIG.routes.join} className={buttonClasses('primary', 'min-h-[52px] w-full')}>
            {t('lobby.closed.action')}
          </Link>
        </section>
      </PageFrame>
    );
  }
  return (
    <PageFrame className="justify-center items-center">
      <p role="status" className="font-title text-title-md text-on-surface-variant flex items-center gap-gutter-sm">
        <Icon name="hourglass_top" className="text-tertiary" />
        {t('lobby.resuming')}
      </p>
    </PageFrame>
  );
}
