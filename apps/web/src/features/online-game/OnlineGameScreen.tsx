import { useEffect, useMemo, useState } from 'react';
import type { RoomSnapshot } from '@splitz/shared';
import { ONLINE_ERROR_KEYS } from '../../api-client';
import { Icon, PageFrame, SoundToggle, buttonClasses } from '../../components';
import { useI18n } from '../../i18n';
import { BoardCanvas, GRID } from '../../rendering';
import { ConfirmDialog } from '../game/ConfirmDialog';
import { MODIFIER_ICONS } from '../game/config';
import { describeSquare } from '../game/describe';
import { noticeMessage, seatLabels } from '../game/labels';
import { ModifierPanel } from '../game/ModifierPanel';
import { ModifierReveal } from '../game/ModifierReveal';
import { ScoreBar } from '../game/ScoreBar';
import { useSoundSetting } from '../home/useSoundSetting';
import { EmoteBar, ReceivedEmotes } from '../lobby/EmoteBar';
import { SEAT_BLOBS } from '../lobby/config';
import { ConnectionBanner, RoomGate } from '../lobby/RoomNotices';
import { useEmotePanel } from '../lobby/useEmotePanel';
import { useRoomRoute } from '../lobby/useRoomRoute';
import { MODIFIER_KEYS } from '../setup/config';
import { OnlineResult } from './OnlineResult';
import { isFreshMatch, onlineSeats, onlineStatus } from './onlineView';
import { useOnlineController } from './useOnlineController';
import { useResultReveal } from './useResultReveal';

/** A snapshot that has a match to show. */
type MatchSnapshot = RoomSnapshot & { readonly view: NonNullable<RoomSnapshot['view']> };

/**
 * The running online match: modifier reveal, then the board with its HUD and controls, and the result
 * once the server says the match is over. The server is the referee: this screen draws the seat's
 * view, asks the shared engine what is legal, and sends each action.
 * @param props - Component props.
 * @param props.snapshot - The room, with a match.
 * @param props.offline - Whether the socket is down.
 * @param props.leaveRoom - Leaves the room for good and goes Home.
 * @param props.send - Sends an action to the server.
 * @returns The screen element.
 */
function OnlineMatch({
  snapshot,
  offline,
  leaveRoom,
  send,
}: {
  snapshot: MatchSnapshot;
  offline: boolean;
  leaveRoom: () => Promise<void>;
  send: Parameters<typeof useOnlineController>[0]['sendAction'];
}) {
  const { t } = useI18n();
  const { soundOn, toggleSound } = useSoundSetting();
  const [revealing, setRevealing] = useState(() => isFreshMatch(snapshot) && snapshot.view.modifier !== 'none');
  const [confirmLeave, setConfirmLeave] = useState(false);
  const [showEmotes, setShowEmotes] = useState(false);
  const controller = useOnlineController({ snapshot, offline, sendAction: send });
  const emotes = useEmotePanel();
  const showResult = useResultReveal(snapshot);
  const { match, viewer, outcome, scene, notice } = controller;
  const opponent = viewer === 'p1' ? 'p2' : 'p1';

  const seated = useMemo(() => onlineSeats(snapshot, t), [snapshot, t]);
  const labels = useMemo(() => ({ p1: seatLabels(seated, 'p1', t), p2: seatLabels(seated, 'p2', t) }), [seated, t]);
  const opponentSeat = snapshot.players.find((p) => p.player === opponent);

  useEffect(() => {
    document.title = t('online.game.pageTitle');
  }, [t]);

  if (showResult) {
    return <OnlineResult snapshot={snapshot} controller={controller} onLeave={() => void leaveRoom()} />;
  }

  if (revealing) {
    return (
      <ModifierReveal
        modifier={snapshot.view.modifier}
        random={snapshot.settings.modifier === 'random'}
        onEnter={() => setRevealing(false)}
      />
    );
  }

  const status = onlineStatus(controller, labels[opponent].sentence);
  const noticeText = notice ? noticeMessage(notice.event, seated, t) : null;
  const over = snapshot.phase === 'finished' || outcome !== null;
  const secretPending = match.modifier === 'secret-moves' ? match.state.pending : null;
  const active = over
    ? []
    : secretPending
      ? (['p1', 'p2'] as const).filter((seat) => secretPending[seat] === null)
      : [controller.myTurn ? viewer : opponent];
  const locked = secretPending && !over ? (['p1', 'p2'] as const).filter((seat) => secretPending[seat] !== null) : [];
  const away = snapshot.phase === 'playing' && opponentSeat !== undefined && !opponentSeat.connected;

  return (
    <PageFrame className="justify-between gap-gutter-md py-gutter-md">
      <header className="flex flex-col gap-gutter-sm">
        <ScoreBar labels={labels} blobs={SEAT_BLOBS} scores={controller.scores} active={active} locked={locked} />
        <div className="flex items-center justify-between gap-gutter-xs">
          <div className="px-gutter-sm py-gutter-xs bg-surface-container-lowest text-tertiary border-2 border-tertiary rounded inline-flex items-center gap-gutter-xs">
            <Icon name={MODIFIER_ICONS[snapshot.view.modifier]} className="text-title-md" />
            <span className="font-label text-label-sm" data-testid="modifier-chip">
              {t(MODIFIER_KEYS[snapshot.view.modifier])}
            </span>
          </div>
          <div className="flex items-center gap-gutter-sm font-label text-label-sm text-on-surface">
            <span className="inline-flex items-center gap-1">
              <span className="w-3 h-3 rounded-full bg-primary border border-outline inline-block" aria-hidden="true" />
              {t('game.legend.split')}
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-3 h-3 rotate-45 bg-tertiary border border-outline inline-block" aria-hidden="true" />
              {t('game.legend.jump')}
            </span>
          </div>
        </div>
        {offline && <ConnectionBanner />}
        {away && !offline && (
          <p
            role="status"
            data-testid="opponent-away"
            className="flex items-center gap-gutter-sm bg-tertiary-container text-on-tertiary-container border-2 border-outline rounded p-gutter-sm font-label text-label-lg"
          >
            <Icon name="wifi_off" className="shrink-0" />
            <span>{t('online.game.opponentAway', { name: labels[opponent].sentence })}</span>
          </p>
        )}
      </header>

      <main className="flex flex-col items-center gap-gutter-sm">
        <div className="w-full min-h-[24px]" role="status" aria-live="polite">
          <p className="font-title text-title-md text-on-surface text-center" data-testid="status-line">
            {t(status.key, status.params)}
          </p>
        </div>
        <div
          dir="ltr"
          className="w-full aspect-square bg-surface-dim border-2 border-tertiary rounded-md p-gutter-sm shadow-lip crt-scanlines"
          style={{ maxWidth: 'max(280px, calc(100dvh - 400px))' }}
        >
          <BoardCanvas
            scene={scene}
            onCellTap={controller.tapCell}
            label={t('game.board.label')}
            describeCell={(at) => {
              const cell = scene.cells[at.row * GRID + at.col];
              return cell ? describeSquare(cell, at, SEAT_BLOBS[viewer], t) : '';
            }}
            fallback={t('game.board.error')}
          />
        </div>
        <div className="w-full min-h-[40px] flex flex-col gap-gutter-xs" role="status" aria-live="polite">
          {noticeText && (
            <p
              key={notice?.id}
              data-testid="notice"
              className="font-label text-label-lg text-on-tertiary-container bg-tertiary-container border-2 border-outline rounded px-gutter-sm py-gutter-xs text-center"
            >
              {t(noticeText.key, noticeText.params)}
            </p>
          )}
          {controller.error && (
            <p role="alert" data-testid="action-error" className="font-label text-label-lg text-error text-center">
              {t(ONLINE_ERROR_KEYS[controller.error])}
            </p>
          )}
        </div>
        <ReceivedEmotes panel={emotes} snapshot={snapshot} />
      </main>

      <footer className="flex flex-col gap-gutter-sm">
        <ModifierPanel controller={controller} opponentName={labels[opponent].sentence} />
        {showEmotes && <EmoteBar panel={emotes} snapshot={snapshot} hideReceived />}
        <div className="flex items-center justify-between gap-gutter-sm">
          <button
            type="button"
            onClick={() => setConfirmLeave(true)}
            className={buttonClasses('surface', 'min-h-[44px] flex-1 px-gutter-md py-gutter-sm')}
          >
            <Icon name="logout" className="text-title-md" />
            <span>{t('online.game.leave')}</span>
          </button>
          <button
            type="button"
            aria-pressed={showEmotes}
            onClick={() => setShowEmotes((open) => !open)}
            className={buttonClasses('surface', 'min-h-[44px] flex-1 px-gutter-md py-gutter-sm')}
          >
            <Icon name="mood" className="text-title-md" />
            <span>{t('lobby.emotes.title')}</span>
          </button>
          <SoundToggle soundOn={soundOn} onToggle={toggleSound} />
        </div>
      </footer>

      {confirmLeave && (
        <ConfirmDialog
          title={t('online.game.leave.title')}
          body={t('online.game.leave.body')}
          confirmLabel={t('online.game.leave.confirm')}
          cancelLabel={t('game.quit.cancel')}
          onCancel={() => setConfirmLeave(false)}
          onConfirm={() => void leaveRoom()}
        />
      )}
    </PageFrame>
  );
}

/**
 * The online Game route, `/game/online`. It keeps itself on the right route (no seat goes to Join, a
 * room back in its lobby goes to the Lobby), explains a closed room, and plays the match.
 * @returns The screen element.
 */
export function OnlineGameScreen() {
  const { room, status, leaveRoom } = useRoomRoute('game');
  const { snapshot } = room;
  if (status !== 'ready' || !snapshot || !snapshot.view) {
    return <RoomGate status={status === 'ready' ? 'resuming' : status} />;
  }
  return (
    <OnlineMatch
      key={snapshot.code}
      snapshot={snapshot as MatchSnapshot}
      offline={room.connection !== 'connected'}
      leaveRoom={leaveRoom}
      send={room.sendAction}
    />
  );
}
