import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArcadeButton, Icon, PageFrame } from '../../components';
import { useI18n } from '../../i18n';
import type { MatchResult } from '../../storage';
import { ClearDialog } from './ClearDialog';
import { SCOREBOARD_CONFIG } from './config';
import { useScoreboard } from './useScoreboard';
import type { MatchRowView, TotalsView } from './viewModel';

const BADGE: Readonly<Record<MatchResult, string>> = {
  win: 'bg-primary text-on-primary',
  loss: 'bg-secondary text-on-secondary',
  draw: 'bg-tertiary-container text-on-tertiary-container',
};

const RECORD_TONE: Readonly<Record<string, string>> = {
  easy: 'text-primary',
  medium: 'text-tertiary',
  hard: 'text-secondary',
};

/**
 * One difficulty card with its wins, losses and draws.
 * @param props - Component props.
 * @param props.item - The card's view.
 * @returns The card element.
 */
function TotalsCard({ item }: { item: TotalsView }) {
  return (
    <div
      data-testid={`totals-${item.difficulty}`}
      data-stagger
      className="bg-surface-container-lowest border-2 border-outline rounded-md p-gutter-sm shadow-lip-sm flex flex-col gap-1 text-center min-w-0"
    >
      <span className="font-label text-label-sm text-on-surface-variant">{item.label}</span>
      <span dir="ltr" className={`font-mono text-mono-md tabular-nums ${RECORD_TONE[item.difficulty] ?? ''}`}>
        {item.record}
      </span>
    </div>
  );
}

/**
 * One row of the recent matches list.
 * @param props - Component props.
 * @param props.row - The row's view.
 * @returns The list item element.
 */
function MatchRow({ row }: { row: MatchRowView }) {
  return (
    <li
      data-testid="match-row"
      data-stagger
      data-result={row.result}
      className="p-gutter-md bg-surface-container-lowest border-2 border-outline rounded-md flex items-center justify-between gap-gutter-sm"
    >
      <div className="flex flex-col min-w-0">
        <span className="font-title text-title-md text-on-surface">{row.title}</span>
        <span className="font-label text-label-sm text-on-surface-variant">{row.detail}</span>
        <span className="font-label text-label-sm text-on-surface-variant tabular-nums">
          {row.date}
        </span>
      </div>
      <div className="flex items-center gap-gutter-sm shrink-0">
        <span dir="ltr" aria-label={row.scoreLabel} className="font-mono text-mono-md tabular-nums">
          {row.score}
        </span>
        <span className={`px-2 py-1 rounded font-label text-label-sm ${BADGE[row.result]}`}>{row.resultLabel}</span>
      </div>
    </li>
  );
}

/**
 * The Scoreboard screen, as in the Stitch "Scoreboard" screen: record per difficulty, the last
 * 20 matches, an empty state, and a confirmed "Clear results" action.
 * @returns The screen element.
 */
export function ScoreboardScreen() {
  const { t } = useI18n();
  const { view, clear } = useScoreboard();
  const [confirming, setConfirming] = useState(false);

  useEffect(() => {
    document.title = t('scoreboard.pageTitle');
  }, [t]);

  return (
    <PageFrame className="gap-gutter-lg">
      <header className="flex items-center justify-between gap-gutter-sm">
        <Link
          to={SCOREBOARD_CONFIG.routes.home}
          aria-label={t('common.back')}
          className="min-h-[44px] min-w-[44px] p-gutter-sm bg-surface-container-lowest text-on-surface border-2 border-outline rounded shadow-lip-sm hover:bg-surface-container-high focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary inline-flex items-center justify-center"
        >
          <Icon name="arrow_back" className="rtl:scale-x-[-1]" />
        </Link>
        <div className="flex flex-col items-center min-w-0">
          <h1 className="font-headline text-headline-md text-tertiary text-center">{t('home.scoreboard')}</h1>
          {/* Only matches against the computer are recorded; say so up front. */}
          <p className="font-label text-label-sm text-on-surface-variant text-center">{t('scoreboard.subtitle')}</p>
        </div>
        <button
          type="button"
          disabled={view.empty}
          onClick={() => setConfirming(true)}
          className="min-h-[44px] min-w-[44px] px-gutter-sm py-gutter-xs bg-secondary text-on-secondary border-2 border-outline rounded shadow-lip-sm font-label text-label-sm cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary disabled:opacity-60 disabled:cursor-not-allowed disabled:shadow-none"
        >
          {t('scoreboard.clear')}
        </button>
      </header>

      {view.empty ? (
        <main
          data-testid="scoreboard-empty"
          data-stagger
          className="flex-1 flex flex-col items-center justify-center text-center gap-gutter-md bg-surface-container-lowest border-2 border-outline rounded-lg p-gutter-xl shadow-lip"
        >
          <Icon name="emoji_events" className="text-display-lg text-tertiary" />
          <h2 className="font-headline text-headline-md text-on-surface">{t('scoreboard.empty.title')}</h2>
          <p className="font-body text-body-md text-on-surface-variant text-pretty max-w-prose">{t('scoreboard.empty.body')}</p>
          <ArcadeButton to={SCOREBOARD_CONFIG.routes.play}>{t('scoreboard.empty.play')}</ArcadeButton>
        </main>
      ) : (
        <main className="flex flex-col gap-gutter-lg flex-1">
          <section aria-labelledby="sb-record" className="flex flex-col gap-gutter-sm">
            <h2 id="sb-record" className="font-title text-title-md text-on-surface">
              {t('scoreboard.record.heading')}
            </h2>
            <p className="font-label text-label-sm text-on-surface-variant">{t('scoreboard.record.legend')}</p>
            <div className="grid grid-cols-3 gap-gutter-sm">
              {view.totals.map((item) => (
                <TotalsCard key={item.difficulty} item={item} />
              ))}
            </div>
            <div
              data-testid="totals-overall"
              data-stagger
              className="bg-surface-dim border-2 border-outline rounded-md p-gutter-sm shadow-lip-sm flex items-center justify-between gap-gutter-sm"
            >
              <span className="font-label text-label-sm text-on-surface-variant">{t('scoreboard.overall')}</span>
              <span dir="ltr" className="font-mono text-mono-md tabular-nums">
                {view.overall.record}
              </span>
              <span className="font-label text-label-sm text-on-surface-variant">
                {t('scoreboard.winRate')}{' '}
                <span dir="ltr" data-testid="win-rate" className="font-mono text-mono-md tabular-nums text-primary">
                  {view.overall.winRate}
                </span>
              </span>
            </div>
          </section>

          <section aria-labelledby="sb-recent" className="flex flex-col gap-gutter-sm">
            <h2 id="sb-recent" className="font-title text-title-md text-on-surface">
              {t('scoreboard.recent.heading')}
            </h2>
            <ul className="flex flex-col gap-gutter-xs">
              {view.matches.map((row) => (
                <MatchRow key={row.id} row={row} />
              ))}
            </ul>
          </section>
        </main>
      )}

      {confirming && (
        <ClearDialog
          title={t('scoreboard.confirm.title')}
          body={t('scoreboard.confirm.body')}
          confirmLabel={t('scoreboard.confirm.yes')}
          cancelLabel={t('scoreboard.confirm.no')}
          onConfirm={() => {
            clear();
            setConfirming(false);
          }}
          onCancel={() => setConfirming(false)}
        />
      )}
    </PageFrame>
  );
}
