import { useEffect, useMemo, useState } from 'react';
import { matchOutcome } from '@splitz/shared';
import type { Player } from '@splitz/shared';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { Icon, PageFrame, SoundToggle, buttonClasses } from '../../components';
import { useI18n } from '../../i18n';
import { BoardCanvas, GRID } from '../../rendering';
import { MODIFIER_KEYS } from '../setup';
import { CrtToggle } from '../crt';
import { useSoundSetting } from '../home/useSoundSetting';
import { createWorkerAiEngine } from '../../workers';
import type { AiEngine } from '../../workers';
import { ConfirmDialog } from './ConfirmDialog';
import { GAME_CONFIG, MODIFIER_ICONS } from './config';
import { describeSquare } from './describe';
import { gameStartsWithReveal, parseGameConfig, resolveGame, buildResultState } from './gameSetup';
import { HandoverOverlay } from './HandoverOverlay';
import { noticeMessage, seatLabels } from './labels';
import { ModifierPanel } from './ModifierPanel';
import { ModifierReveal } from './ModifierReveal';
import { ScoreBar } from './ScoreBar';
import { statusMessage } from './status';
import type { ResolvedGame } from './types';
import { useGameController } from './useGameController';

/** Props for `GameScreen`. */
export interface GameScreenProps {
  /** Creates the computer's engine. Defaults to the web worker; tests pass a fake. */
  readonly createEngine?: () => AiEngine;
}

/**
 * Creates the AI engine once for the screen and stops it when the screen closes.
 * @param create - Engine factory.
 * @returns The engine.
 */
function useAiEngine(create: () => AiEngine): AiEngine {
  const [engine] = useState(create);
  useEffect(() => () => engine.dispose(), [engine]);
  return engine;
}

/** The two confirmations the player can be asked for. */
type Confirm = 'quit' | 'forfeit' | null;

/**
 * The running match: modifier reveal, then the board with its HUD and controls. Moves to the
 * Result screen when the match ends.
 * @param props - Component props.
 * @param props.game - The resolved game.
 * @param props.createEngine - Engine factory.
 * @returns The screen element.
 */
function GamePlay({ game, createEngine }: { game: ResolvedGame; createEngine: () => AiEngine }) {
  const { t } = useI18n();
  const navigate = useNavigate();
  const { soundOn, toggleSound } = useSoundSetting();
  const engine = useAiEngine(createEngine);
  const [revealing, setRevealing] = useState(gameStartsWithReveal(game));
  const [confirm, setConfirm] = useState<Confirm>(null);
  const controller = useGameController({ game, engine, paused: revealing || confirm !== null });
  const { match, viewer, outcome, scene, notice } = controller;

  const labels = useMemo(
    () => ({ p1: seatLabels(game, 'p1', t), p2: seatLabels(game, 'p2', t) }),
    [game, t],
  );
  const blobs = useMemo(() => ({ p1: game.seats.p1.blob, p2: game.seats.p2.blob }), [game.seats]);
  const opponent = viewer === 'p1' ? 'p2' : 'p1';

  useEffect(() => {
    document.title = t('game.pageTitle');
  }, [t]);

  // When the match ends, leave the final board in view for a moment, then show the result.
  useEffect(() => {
    if (!outcome) return undefined;
    const forfeited = matchOutcome(match) === null;
    const timer = setTimeout(
      () => navigate('/result', { replace: true, state: buildResultState(game, outcome) }),
      forfeited ? 0 : GAME_CONFIG.endDelayMs,
    );
    return () => clearTimeout(timer);
  }, [outcome, match, game, navigate]);

  if (revealing) {
    return (
      <ModifierReveal
        modifier={game.modifier}
        random={game.config.modifier === 'random'}
        onEnter={() => setRevealing(false)}
      />
    );
  }

  const status = statusMessage(game, controller, t);
  const noticeText = notice ? noticeMessage(notice.event, game, t) : null;
  const acting: Player[] = controller.canAct ? [viewer] : controller.thinking ? [opponent] : [];
  const active: readonly Player[] = match.modifier === 'secret-moves' ? (['p1', 'p2'] as const).filter((s) => match.state.pending[s] === null) : acting;
  const locked: readonly Player[] = match.modifier === 'secret-moves' ? (['p1', 'p2'] as const).filter((s) => match.state.pending[s] !== null && !outcome) : [];
  const ownBlob = blobs[viewer];

  return (
    <PageFrame className="justify-between gap-gutter-md py-gutter-md">
      <header className="flex flex-col gap-gutter-sm">
        <ScoreBar labels={labels} blobs={blobs} scores={controller.scores} active={outcome ? [] : active} locked={locked} />
        <div className="flex items-center justify-between gap-gutter-xs">
          <div className="px-gutter-sm py-gutter-xs bg-surface-container-lowest text-tertiary border-2 border-tertiary rounded inline-flex items-center gap-gutter-xs">
            <Icon name={MODIFIER_ICONS[game.modifier]} className="text-title-md" />
            <span className="font-label text-label-sm" data-testid="modifier-chip">
              {t(MODIFIER_KEYS[game.modifier])}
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
          style={{ maxWidth: 'max(280px, calc(100dvh - 360px))' }}
        >
          <BoardCanvas
            scene={scene}
            onCellTap={controller.tapCell}
            label={t('game.board.label')}
            describeCell={(at) => {
              const cell = scene.cells[at.row * GRID + at.col];
              return cell ? describeSquare(cell, at, ownBlob, t) : '';
            }}
            fallback={t('game.board.error')}
          />
        </div>
        <div className="w-full min-h-[40px]" role="status" aria-live="polite">
          {noticeText && (
            <p
              key={notice?.id}
              data-testid="notice"
              className="font-label text-label-lg text-on-tertiary-container bg-tertiary-container border-2 border-outline rounded px-gutter-sm py-gutter-xs text-center"
            >
              {t(noticeText.key, noticeText.params)}
            </p>
          )}
          {controller.aiFailed && (
            <button type="button" onClick={controller.retryAi} className={buttonClasses('secondary', 'min-h-[44px] w-full')}>
              {t('game.ai.retry')}
            </button>
          )}
        </div>
      </main>

      <footer className="flex flex-col gap-gutter-sm">
        <ModifierPanel controller={controller} opponentName={labels[opponent].sentence} />
        <div className="flex items-center justify-between gap-gutter-sm">
          <button
            type="button"
            onClick={() => setConfirm('quit')}
            className={buttonClasses('surface', 'min-h-[44px] flex-1 px-gutter-md py-gutter-sm')}
          >
            <Icon name="menu" className="text-title-md" />
            <span>{t('game.menu')}</span>
          </button>
          <button
            type="button"
            onClick={() => setConfirm('forfeit')}
            disabled={outcome !== null}
            className={buttonClasses('surface', 'min-h-[44px] flex-1 px-gutter-md py-gutter-sm')}
          >
            <Icon name="flag" className="text-title-md" />
            <span>{t('game.forfeit')}</span>
          </button>
          <CrtToggle />
          <SoundToggle soundOn={soundOn} onToggle={toggleSound} />
        </div>
      </footer>

      {controller.handover && (
        <HandoverOverlay labels={labels[viewer]} blob={blobs[viewer]} onReady={controller.acknowledgeHandover} />
      )}

      {confirm === 'quit' && (
        <ConfirmDialog
          title={t('game.quit.title')}
          body={t('game.quit.body')}
          confirmLabel={t('game.quit.confirm')}
          cancelLabel={t('game.quit.cancel')}
          onCancel={() => setConfirm(null)}
          onConfirm={() => navigate('/', { replace: true })}
        />
      )}
      {confirm === 'forfeit' && (
        <ConfirmDialog
          title={t('game.forfeit.title')}
          body={t('game.forfeit.body')}
          confirmLabel={t('game.forfeit.confirm')}
          cancelLabel={t('game.quit.cancel')}
          onCancel={() => setConfirm(null)}
          onConfirm={() => {
            setConfirm(null);
            controller.forfeit(viewer);
          }}
        />
      )}
    </PageFrame>
  );
}

/**
 * The Game route. It reads the setup from the router state (a page opened directly has none and
 * goes Home), decides the random picks and plays the match.
 * @param props - Component props.
 * @param props.createEngine - Engine factory; the web worker by default.
 * @returns The screen element.
 */
export function GameScreen({ createEngine = createWorkerAiEngine }: GameScreenProps) {
  const location = useLocation();
  const config = useMemo(() => parseGameConfig(location.state), [location.state]);
  const game = useMemo(() => (config ? resolveGame(config) : null), [config]);
  if (!game) return <Navigate to="/" replace />;
  return <GamePlay key={location.key} game={game} createEngine={createEngine} />;
}
