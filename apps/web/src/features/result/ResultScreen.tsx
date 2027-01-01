import { useEffect, useMemo, useRef } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { ArcadeButton, CountUp, Icon, PageFrame } from '../../components';
import { useI18n } from '../../i18n';
import { MOTION_CONFIG, useCelebration } from '../../motion';
import { parseResultState } from '../game/gameSetup';
import type { ResultState } from '../game';
import { BOARD_KEYS, MODIFIER_KEYS } from '../setup';
import { RESULT_CONFIG } from './config';
import { useRecordMatch } from './useRecordMatch';
import { buildResultView } from './viewModel';
import type { ResultTone } from './viewModel';

const TITLE_TONE: Readonly<Record<ResultTone, string>> = {
  win: 'text-tertiary',
  lose: 'text-secondary',
  draw: 'text-on-surface',
};

/**
 * The match result, as in the Stitch "Result" screen: banner, final score, board and rule played,
 * and the actions.
 * @param props - Component props.
 * @param props.state - The validated result state.
 * @returns The screen element.
 */
function ResultContent({ state }: { state: ResultState }) {
  const { t } = useI18n();
  const navigate = useNavigate();
  const view = useMemo(() => buildResultView(state, t), [state, t]);
  useRecordMatch(state);
  const bannerRef = useRef<HTMLElement | null>(null);
  useCelebration(bannerRef, view.tone);

  useEffect(() => {
    document.title = t('result.pageTitle');
  }, [t]);

  const settingsRoute = state.config.mode === 'cpu' ? RESULT_CONFIG.routes.setupCpu : RESULT_CONFIG.routes.setup2p;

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
                {seat.typed ? <bdi>{seat.label}</bdi> : seat.label}
              </span>
              <CountUp
                value={seat.score}
                count={{ fromZero: true, duration: MOTION_CONFIG.count.resultDuration, delay: MOTION_CONFIG.count.resultDelay }}
                className="font-mono text-mono-lg tabular-nums text-on-surface"
              />
            </div>
          ))}
        </section>

        <dl data-stagger className="grid grid-cols-2 gap-gutter-sm text-center">
          <div className="bg-surface-container-lowest border-2 border-outline rounded p-gutter-sm flex flex-col gap-gutter-xs">
            <dt className="font-label text-label-sm text-on-surface-variant">{t('result.board')}</dt>
            <dd data-testid="result-board" className="font-body text-body-md">{t(BOARD_KEYS[state.board])}</dd>
          </div>
          <div className="bg-surface-container-lowest border-2 border-outline rounded p-gutter-sm flex flex-col gap-gutter-xs">
            <dt className="font-label text-label-sm text-on-surface-variant">{t('result.modifier')}</dt>
            <dd data-testid="result-modifier" className="font-body text-body-md">{t(MODIFIER_KEYS[state.modifier])}</dd>
          </div>
        </dl>
      </main>

      <footer data-stagger className="flex flex-col gap-gutter-sm">
        <ArcadeButton onClick={() => navigate(RESULT_CONFIG.routes.game, { replace: true, state: state.config })} className="w-full min-h-[52px]">
          <Icon name="replay" className="text-title-lg" />
          {t('result.playAgain')}
        </ArcadeButton>
        <ArcadeButton variant="surface" to={settingsRoute} className="w-full">
          <Icon name="tune" className="text-title-md" />
          {t('result.changeSettings')}
        </ArcadeButton>
        <ArcadeButton variant="surface" to={RESULT_CONFIG.routes.home} className="w-full">
          <Icon name="home" className="text-title-md" />
          {t('common.home')}
        </ArcadeButton>
      </footer>
    </PageFrame>
  );
}

/**
 * The Result screen at `/result`. Without valid router state from the Game screen it goes Home.
 * @returns The screen element, or a redirect.
 */
export function ResultScreen() {
  const location = useLocation();
  const state = useMemo(() => parseResultState(location.state), [location.state]);
  if (!state) return <Navigate to={RESULT_CONFIG.routes.home} replace />;
  return <ResultContent state={state} />;
}
