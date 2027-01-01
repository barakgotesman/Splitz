// @vitest-environment jsdom
import { StrictMode } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import type { Outcome } from '@splitz/shared';
import { afterEach, describe, expect, it } from 'vitest';
import { I18nProvider } from '../../i18n';
import { loadScoreboard } from '../../storage';
import type { GameConfig, ResultState } from '../game';
import { ResultScreen } from './ResultScreen';

const CPU: GameConfig = { mode: 'cpu', blob: 'goop', difficulty: 'hard', board: 'random', modifier: 'random' };
const TWO: GameConfig = {
  mode: '2p',
  names: { p1: 'Dana', p2: 'Yossi' },
  blobs: { p1: 'goop', p2: 'zap' },
  board: 'random',
  modifier: 'random',
};

/**
 * Builds a result state.
 * @param config - Setup played.
 * @param outcome - Final outcome.
 * @param seed - Match seed.
 * @returns The state.
 */
function result(config: GameConfig, outcome: Outcome, seed = 5): ResultState {
  return { config, outcome, modifier: 'fog', board: 'diamond', seed };
}

/**
 * Shows where the app navigated and with which state.
 * @returns The probe element.
 */
function Probe() {
  const location = useLocation();
  return <pre data-testid="probe">{`${location.pathname} ${JSON.stringify(location.state)}`}</pre>;
}

/**
 * Renders the Result screen at /result with the given router state.
 * @param state - Router state.
 * @param strict - Wrap in StrictMode.
 * @returns Nothing.
 */
function renderResult(state: unknown, strict = false): void {
  const tree = (
    <I18nProvider>
      <MemoryRouter initialEntries={[{ pathname: '/result', state }]}>
        <Routes>
          <Route path="/result" element={<ResultScreen />} />
          <Route path="*" element={<Probe />} />
        </Routes>
      </MemoryRouter>
    </I18nProvider>
  );
  render(strict ? <StrictMode>{tree}</StrictMode> : tree);
}

describe('ResultScreen', () => {
  afterEach(() => {
    cleanup();
    localStorage.clear();
  });

  it('shows a win against the computer and records it', () => {
    renderResult(result(CPU, { winner: 'p1', p1: 30, p2: 19 }));
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('YOU WIN!');
    expect(screen.getByTestId('result-score-p1').textContent).toContain('30');
    expect(screen.getByTestId('result-score-p2').textContent).toContain('19');
    expect(screen.getByTestId('result-board').textContent).toBe('Diamond');
    expect(screen.getByTestId('result-modifier').textContent).toBe('Fog');
    const board = loadScoreboard();
    expect(board.totals.hard.wins).toBe(1);
    expect(board.matches[0]?.score).toEqual({ you: 30, computer: 19 });
  });

  it('shows a loss against the computer', () => {
    renderResult(result(CPU, { winner: 'p2', p1: 16, p2: 29 }));
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('GAME OVER');
    expect(loadScoreboard().totals.hard.losses).toBe(1);
  });

  it('shows a draw', () => {
    renderResult(result(CPU, { winner: 'draw', p1: 24, p2: 24 }));
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('DRAW!');
    expect(loadScoreboard().totals.hard.draws).toBe(1);
  });

  it('names the winner in 2 players and never records it', () => {
    renderResult(result(TWO, { winner: 'p2', p1: 20, p2: 29 }));
    expect(screen.getByRole('heading', { level: 1 }).textContent).toContain('Yossi');
    expect(screen.getByTestId('result-score-p1').textContent).toContain('Dana');
    expect(loadScoreboard().matches).toEqual([]);
  });

  it('records once under StrictMode and after a remount (refresh)', () => {
    const state = result(CPU, { winner: 'p1', p1: 30, p2: 19 });
    renderResult(state, true);
    cleanup();
    renderResult(state, true);
    const board = loadScoreboard();
    expect(board.matches).toHaveLength(1);
    expect(board.totals.hard.wins).toBe(1);
  });

  it('goes Home without valid state', () => {
    renderResult(undefined);
    expect(screen.getByTestId('probe').textContent).toMatch(/^\//);
    expect(loadScoreboard().matches).toEqual([]);
  });

  it('plays again with the same setup and links to settings and Home', () => {
    renderResult(result(CPU, { winner: 'p1', p1: 30, p2: 19 }));
    const links = screen.getAllByRole('link').map((a) => a.getAttribute('href'));
    expect(links).toEqual(['/setup/cpu', '/']);
    fireEvent.click(screen.getByRole('button', { name: /play again/i }));
    expect(screen.getByTestId('probe').textContent).toContain('/game');
    expect(screen.getByTestId('probe').textContent).toContain('"mode":"cpu"');
  });

  it('sends 2 players back to their own setup', () => {
    renderResult(result(TWO, { winner: 'p1', p1: 25, p2: 24 }));
    expect(screen.getAllByRole('link')[0]?.getAttribute('href')).toBe('/setup/2p');
  });
});
