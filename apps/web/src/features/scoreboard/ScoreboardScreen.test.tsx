// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import { I18nProvider } from '../../i18n';
import { loadScoreboard, recordMatch } from '../../storage';
import type { MatchEntry } from '../../storage';
import { ScoreboardScreen } from './ScoreboardScreen';
import { formatWinRate } from './viewModel';

/**
 * Builds a match entry with sensible defaults.
 * @param over - Fields to override.
 * @returns The entry.
 */
function entry(over: Partial<MatchEntry> = {}): MatchEntry {
  return {
    id: 'm1',
    date: '2027-01-01T10:00:00.000Z',
    difficulty: 'easy',
    board: 'gates',
    modifier: 'none',
    score: { you: 30, computer: 19 },
    result: 'win',
    ...over,
  };
}

/**
 * Renders the screen inside the providers it needs.
 * @returns Nothing.
 */
function renderScreen(): void {
  render(
    <I18nProvider>
      <MemoryRouter>
        <ScoreboardScreen />
      </MemoryRouter>
    </I18nProvider>,
  );
}

describe('ScoreboardScreen', () => {
  afterEach(() => {
    cleanup();
    localStorage.clear();
  });

  it('shows the empty state and disables clear when there are no results', () => {
    renderScreen();
    expect(screen.getByTestId('scoreboard-empty')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'CLEAR' }).hasAttribute('disabled')).toBe(true);
    expect(screen.getByRole('link', { name: 'PLAY NOW' }).getAttribute('href')).toBe('/setup/cpu');
  });

  it('shows totals, win rate and matches newest first', () => {
    recordMatch(entry({ id: 'a', result: 'win', date: '2027-01-01T10:00:00.000Z' }));
    recordMatch(entry({ id: 'b', result: 'loss', difficulty: 'hard', modifier: 'fog', score: { you: 19, computer: 26 } }));
    recordMatch(entry({ id: 'c', result: 'win', difficulty: 'easy' }));
    recordMatch(entry({ id: 'd', result: 'draw', difficulty: 'medium', score: { you: 22, computer: 22 } }));
    renderScreen();
    expect(within(screen.getByTestId('totals-easy')).getByText('2W-0L-0D')).toBeTruthy();
    expect(within(screen.getByTestId('totals-medium')).getByText('0W-0L-1D')).toBeTruthy();
    expect(within(screen.getByTestId('totals-hard')).getByText('0W-1L-0D')).toBeTruthy();
    expect(screen.getByTestId('win-rate').textContent).toBe('50%');
    const rows = screen.getAllByTestId('match-row');
    const [first, , third] = rows as [HTMLElement, HTMLElement, HTMLElement, HTMLElement];
    expect(rows.map((r) => r.getAttribute('data-result'))).toEqual(['draw', 'win', 'loss', 'win']);
    expect(within(first).getByText('22-22')).toBeTruthy();
    expect(within(third).getByText('Fog • Gates')).toBeTruthy();
    expect(within(third).getByText('vs CPU (Hard)')).toBeTruthy();
  });

  it('formats the win rate, with a dash for no games', () => {
    expect(formatWinRate(2, 3)).toBe('67%');
    expect(formatWinRate(0, 0)).toBe('-');
  });

  it('cancels clearing and keeps the results', () => {
    recordMatch(entry());
    renderScreen();
    fireEvent.click(screen.getByRole('button', { name: 'CLEAR' }));
    const dialog = screen.getByRole('alertdialog');
    expect(document.activeElement).toBe(within(dialog).getByRole('button', { name: 'KEEP' }));
    fireEvent.click(within(dialog).getByRole('button', { name: 'KEEP' }));
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(loadScoreboard().matches).toHaveLength(1);
    expect(screen.getAllByTestId('match-row')).toHaveLength(1);
  });

  it('closes the dialog with Escape', () => {
    recordMatch(entry());
    renderScreen();
    fireEvent.click(screen.getByRole('button', { name: 'CLEAR' }));
    fireEvent.keyDown(screen.getByRole('alertdialog'), { key: 'Escape' });
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(loadScoreboard().matches).toHaveLength(1);
  });

  it('keeps Tab focus inside the dialog', () => {
    recordMatch(entry());
    renderScreen();
    fireEvent.click(screen.getByRole('button', { name: 'CLEAR' }));
    const dialog = screen.getByRole('alertdialog');
    const confirm = within(dialog).getByRole('button', { name: 'CLEAR RESULTS' });
    confirm.focus();
    fireEvent.keyDown(confirm, { key: 'Tab' });
    expect(document.activeElement).toBe(within(dialog).getByRole('button', { name: 'KEEP' }));
  });

  it('clears everything after confirming', () => {
    recordMatch(entry());
    renderScreen();
    fireEvent.click(screen.getByRole('button', { name: 'CLEAR' }));
    fireEvent.click(screen.getByRole('button', { name: 'CLEAR RESULTS' }));
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(screen.getByTestId('scoreboard-empty')).toBeTruthy();
    expect(loadScoreboard().matches).toEqual([]);
  });

  it('shows the empty state for corrupt storage without crashing', () => {
    localStorage.setItem('splitz.scoreboard', '{not json');
    renderScreen();
    expect(screen.getByTestId('scoreboard-empty')).toBeTruthy();
    cleanup();
    localStorage.setItem('splitz.scoreboard', JSON.stringify({ version: 1, totals: 5, matches: 'x' }));
    renderScreen();
    expect(screen.getByTestId('scoreboard-empty')).toBeTruthy();
  });

  it('renders Hebrew labels', () => {
    localStorage.setItem('splitz.settings', JSON.stringify({ version: 1, lang: 'he', soundOn: true }));
    recordMatch(entry({ result: 'loss', difficulty: 'hard', modifier: 'fog' }));
    renderScreen();
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('טבלת שיאים');
    expect(screen.getByRole('button', { name: 'נקה' })).toBeTruthy();
    expect(screen.getByText('מול המחשב (קשה)')).toBeTruthy();
    expect(screen.getByText('הפסד')).toBeTruthy();
    expect(within(screen.getByTestId('totals-hard')).getByText('0-1-0')).toBeTruthy();
  });
});
