import { useEffect } from 'react';
import { ONLINE_ERROR_KEYS } from '../../api-client';
import { Icon, PageFrame, buttonClasses } from '../../components';
import { useI18n } from '../../i18n';
import { ConfirmDialog } from '../game/ConfirmDialog';
import { BlobChoice } from './BlobChoice';
import { EmoteBar } from './EmoteBar';
import { PlayerList } from './PlayerList';
import { ConnectionBanner, RoomGate } from './RoomNotices';
import { SettingsPanel } from './SettingsPanel';
import { useLobby } from './useLobby';
import type { StartState } from './useLobby';
import type { TranslationKey } from '../../i18n';

/** Text of the waiting states under the host's Start button, and for a guest. */
const WAITING_KEYS: Readonly<Record<Exclude<StartState, 'ready'>, TranslationKey>> = {
  'waiting-opponent': 'lobby.waiting.opponent',
  'waiting-reconnect': 'lobby.waiting.reconnect',
  'waiting-host': 'lobby.waiting.host',
};

/**
 * The Online Lobby, as in the Stitch "Lobby" screen: room code with copy buttons, the two seats, the
 * match settings (host edits, guest reads), the Start button or a clear waiting state, emotes and Leave.
 * It keeps itself on the right route: no seat goes to Join, a started match goes to the online game.
 * @returns The screen element.
 */
export function LobbyScreen() {
  const { t } = useI18n();
  const lobby = useLobby();
  const { snapshot } = lobby;

  useEffect(() => {
    document.title = t('lobby.pageTitle');
  }, [t]);

  if (lobby.status !== 'ready' || !snapshot || !lobby.settings) {
    return <RoomGate status={lobby.status === 'ready' ? 'resuming' : lobby.status} />;
  }

  const copied = lobby.inviteCopy.status === 'copied';
  const copyFailed = lobby.inviteCopy.status === 'failed';
  const announcement = [
    copied ? t('lobby.invite.announce') : '',
    lobby.codeCopy.status === 'copied' ? t('lobby.code.copied') : '',
    lobby.becameHost ? t('lobby.hostNow') : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <PageFrame className="justify-between gap-gutter-lg">
      <header className="flex items-center justify-between gap-gutter-sm">
        <button
          type="button"
          data-sfx="back"
          onClick={lobby.askLeave}
          aria-label={t('lobby.back')}
          className="min-h-[44px] min-w-[44px] p-gutter-sm bg-surface-container-lowest text-on-surface border-2 border-outline rounded shadow-lip-sm hover:bg-surface-container-high active:translate-y-[2px] active:shadow-lip-xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary inline-flex items-center justify-center cursor-pointer"
        >
          <Icon name="arrow_back" className="rtl:scale-x-[-1]" />
        </button>
        <h1 className="font-headline text-headline-md text-tertiary text-center">{t('lobby.title')}</h1>
        <div className="w-[44px]" aria-hidden="true" />
      </header>

      {lobby.offline && <ConnectionBanner />}

      <main className="flex flex-col gap-gutter-lg flex-1">
        <section
          aria-labelledby="code-title"
          data-stagger
          className="bg-surface-dim text-on-surface border-2 border-tertiary rounded-lg p-gutter-lg shadow-lip crt-scanlines flex flex-col items-center gap-gutter-sm text-center"
        >
          <span id="code-title" className="font-label text-label-sm text-primary">
            {t('lobby.code.label')}
          </span>
          {/* The code stays Latin and left-to-right in Hebrew too. */}
          <div dir="ltr" className="flex items-center justify-center gap-gutter-sm">
            <p data-testid="room-code" className="font-mono text-mono-lg text-on-surface tracking-widest tabular-nums">
              {snapshot.code}
            </p>
            <button
              type="button"
              onClick={lobby.copyCode}
              aria-label={t('lobby.code.copy')}
              className="min-h-[44px] min-w-[44px] bg-surface-container-lowest text-on-surface border-2 border-outline rounded shadow-lip-xs inline-flex items-center justify-center cursor-pointer hover:bg-surface-container-high focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              <Icon name={lobby.codeCopy.status === 'copied' ? 'check' : 'content_copy'} className="text-title-md" />
            </button>
          </div>
          <button type="button" onClick={lobby.copyInvite} className={buttonClasses('gold', 'min-h-[44px] w-full')}>
            <Icon name={copied ? 'check' : 'link'} className="text-title-md" />
            <span>{t(copied ? 'lobby.invite.copied' : 'lobby.invite.copy')}</span>
          </button>
          {copyFailed && (
            <div className="w-full flex flex-col gap-gutter-xs">
              <p className="font-label text-label-sm text-error">{t('lobby.invite.failed')}</p>
              <input
                readOnly
                dir="ltr"
                value={lobby.url}
                aria-label={t('lobby.invite.field')}
                onFocus={(event) => event.currentTarget.select()}
                className="w-full min-h-[44px] bg-surface-container-lowest border-2 border-outline rounded px-gutter-sm font-mono text-mono-md"
              />
            </div>
          )}
          {/* Announces copy results and the host handover to screen readers. */}
          <p role="status" aria-live="polite" className="sr-only" data-testid="lobby-announce">
            {announcement}
          </p>
        </section>

        <PlayerList snapshot={snapshot} />

        {lobby.me && lobby.canChooseBlob && <BlobChoice me={lobby.me} opponent={lobby.opponent} onChange={lobby.changeBlob} />}

        <SettingsPanel settings={lobby.settings} editable={lobby.isHost} onChange={lobby.changeSettings} />

        {lobby.becameHost && (
          <p className="font-label text-label-lg text-on-tertiary-container bg-tertiary-container border-2 border-outline rounded px-gutter-sm py-gutter-xs text-center">
            {t('lobby.hostNow')}
          </p>
        )}

        <EmoteBar panel={lobby.emotes} snapshot={snapshot} />

        {lobby.error && (
          <p
            role="alert"
            className="flex items-center gap-gutter-sm bg-error-container text-on-error-container border-2 border-error rounded p-gutter-sm font-label text-label-lg"
          >
            <Icon name="error" className="text-error shrink-0" />
            <span>{t(ONLINE_ERROR_KEYS[lobby.error])}</span>
          </p>
        )}
      </main>

      <footer className="flex flex-col gap-gutter-sm">
        {lobby.start === 'ready' ? (
          <button
            type="button"
            onClick={lobby.startMatch}
            disabled={lobby.starting || lobby.offline}
            className={buttonClasses('primary', 'min-h-[52px] w-full')}
          >
            <Icon name="play_arrow" />
            <span>{t(lobby.starting ? 'lobby.starting' : 'lobby.start')}</span>
          </button>
        ) : lobby.isHost ? (
          // Stitch: a disabled button that says what it waits for.
          <button
            type="button"
            disabled
            data-testid="waiting-state"
            className="min-h-[52px] w-full px-gutter-lg py-gutter-md bg-surface-container text-on-surface-variant border-2 border-outline-variant rounded opacity-70 cursor-not-allowed flex items-center justify-center gap-gutter-sm font-label text-label-lg"
          >
            <Icon name="hourglass_top" className="text-title-md" />
            <span>{t(WAITING_KEYS[lobby.start], { name: lobby.opponent?.name ?? '' })}</span>
          </button>
        ) : (
          <div
            role="status"
            data-testid="waiting-state"
            className="min-h-[52px] w-full px-gutter-lg py-gutter-md bg-surface-container text-on-surface-variant border-2 border-outline-variant rounded flex items-center justify-center gap-gutter-sm font-label text-label-lg text-center"
          >
            <Icon name="hourglass_top" className="text-title-md" />
            <span>{t(WAITING_KEYS[lobby.start])}</span>
          </div>
        )}
        <button type="button" onClick={lobby.askLeave} className={buttonClasses('surface', 'min-h-[48px] w-full')}>
          <Icon name="logout" className="text-title-md" />
          <span>{t('lobby.leave')}</span>
        </button>
      </footer>

      {lobby.confirmLeave && (
        <ConfirmDialog
          title={t('lobby.leave.title')}
          body={t('lobby.leave.body')}
          confirmLabel={t('lobby.leave.confirm')}
          cancelLabel={t('lobby.leave.cancel')}
          onCancel={lobby.cancelLeave}
          onConfirm={lobby.leave}
        />
      )}
    </PageFrame>
  );
}
