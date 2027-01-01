import { useEffect, useRef } from 'react';
import type { RoomSnapshot } from '@splitz/shared';
import { ONLINE_ERROR_KEYS } from '../../api-client';
import { ArcadeButton, CountUp, Icon, PageFrame } from '../../components';
import { useI18n } from '../../i18n';
import { MOTION_CONFIG, useCelebration } from '../../motion';
import { BOARD_KEYS, MODIFIER_KEYS } from '../setup/config';
import { buildOnlineResult } from './resultView';
import type { ResultTone } from './resultView';
import { useBackToLobby } from './useBackToLobby';
import type { OnlineController } from './useOnlineController';

const TITLE_TONE: Readonly<Record<ResultTone, string>> = {
  win: 'text-tertiary',
  lose: 'text-secondary',
  draw: 'text-on-surface',
};

/** Props for `OnlineResult`. */
export interface OnlineResultProps {
  readonly snapshot: RoomSnapshot;
  readonly controller: OnlineController;
  /** Leaves the room for good and goes Home. */
  readonly onLeave: () => void;
}

/**
 * The result of an online match, styled like the Result screen: banner, final score, board and rule,
 * and the actions. Only the host can take everyone back to the lobby; the other player waits. The
 * match is not recorded in the scoreboard, which is for games against the computer only.
 * @param props - Component props.
 * @param props.snapshot - The finished room.
 * @param props.controller - The online controller, for the final scores.
 * @param props.onLeave - Called on Leave room.
 * @returns The result element.
 */
export function OnlineResult({ snapshot, controller, onLeave }: OnlineResultProps) {
  const { t } = useI18n();
  const back = useBackToLobby();
  const view = buildOnlineResult(snapshot, controller.scores, t);
  const bannerRef = useRef<HTMLElement | null>(null);
  useCelebration(bannerRef, view.tone);

  useEffect(() => {
    document.title = t('result.pageTitle');
  }, [t]);

  return (
    <PageFrame className="justify-between gap-gutter-lg">
      <main className="flex flex-col gap-gutter-lg flex-1 justify-center">
        <section
          ref={bannerRef}
          data-testid="result-banner"
          data-stagger
          data-tone={view.tone}
          className="bg-surface-dim text-on-surface border-2 border-tertiary rounded-lg p-gutter-xl shadow-lip flex flex-col items-center text-center gap-gutter-md"
        >
          <h1 className={`font-display text-display-lg-mobile ${TITLE_TONE[view.tone]}`} aria-live="polite">
            {view.title}
          </h1>
          <p className="font-body text-body-md text-primary">{view.subtitle}</p>
        </section>

        <section
          aria-label={t('result.score.heading')}
          data-stagger
          className="bg-surface-container-lowest border-2 border-outline rounded-md p-gutter-lg shadow-lip grid grid-cols-2 gap-gutter-md text-center"
        >
          {view.seats.map((seat) => (
            <div
              key={seat.seat}
              data-testid={`result-score-${seat.seat}`}
              data-winner={seat.winner}
              className={`flex flex-col items-center gap-gutter-xs min-w-0 ${seat.seat === 'p2' ? 'border-s-2 border-outline' : ''}`}
            >
              <span className={`font-label text-label-sm max-w-full break-words ${seat.seat === 'p1' ? 'text-primary' : 'text-secondary'}`}>
                <bdi>{seat.label}</bdi>
              </span>
              {seat.score === null ? (
                <span dir="ltr" className="font-mono text-mono-lg tabular-nums text-on-surface">
                  ?
                </span>
              ) : (
                <CountUp
                  value={seat.score}
                  count={{ fromZero: true, duration: MOTION_CONFIG.count.resultDuration, delay: MOTION_CONFIG.count.resultDelay }}
                  className="font-mono text-mono-lg tabular-nums text-on-surface"
                />
              )}
            </div>
          ))}
        </section>

        <dl data-stagger className="grid grid-cols-2 gap-gutter-sm text-center">
          <div className="bg-surface-container-lowest border-2 border-outline rounded p-gutter-sm flex flex-col gap-gutter-xs">
            <dt className="font-label text-label-sm text-on-surface-variant">{t('result.board')}</dt>
            <dd data-testid="result-board" className="font-body text-body-md">
              {t(BOARD_KEYS[view.board ?? snapshot.settings.board])}
            </dd>
          </div>
          <div className="bg-surface-container-lowest border-2 border-outline rounded p-gutter-sm flex flex-col gap-gutter-xs">
            <dt className="font-label text-label-sm text-on-surface-variant">{t('result.modifier')}</dt>
            <dd data-testid="result-modifier" className="font-body text-body-md">
              {t(MODIFIER_KEYS[view.modifier])}
            </dd>
          </div>
        </dl>
      </main>

      <footer data-stagger className="flex flex-col gap-gutter-sm">
        {snapshot.you.isHost ? (
          <ArcadeButton onClick={back.go} disabled={back.busy} className="w-full min-h-[52px]">
            <Icon name="replay" className="text-title-lg" />
            {t(back.busy ? 'online.game.result.backing' : 'online.game.result.backToLobby')}
          </ArcadeButton>
        ) : (
          <p
            role="status"
            data-testid="waiting-host"
            className="min-h-[52px] w-full px-gutter-lg py-gutter-md bg-surface-container text-on-surface-variant border-2 border-outline-variant rounded flex items-center justify-center gap-gutter-sm font-label text-label-lg text-center"
          >
            <Icon name="hourglass_top" className="text-title-md" />
            {t('online.game.result.waitHost')}
          </p>
        )}
        {back.error && (
          <p role="alert" className="font-label text-label-lg text-error text-center">
            {t(ONLINE_ERROR_KEYS[back.error])}
          </p>
        )}
        <ArcadeButton variant="surface" onClick={onLeave} className="w-full">
          <Icon name="logout" className="text-title-md" />
          {t('online.game.result.leave')}
        </ArcadeButton>
      </footer>
    </PageFrame>
  );
}
