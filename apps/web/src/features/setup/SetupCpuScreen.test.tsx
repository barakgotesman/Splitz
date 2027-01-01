// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { createRng } from '@splitz/shared';
import { afterEach, describe, expect, it } from 'vitest';
import { I18nProvider } from '../../i18n';
import { loadCpuSetup } from '../../storage';
import { parseSetupConfig, resolveSetup } from './resolve';
import { SetupCpuScreen } from './SetupCpuScreen';

/**
 * Shows the router state it received, standing in for the Game screen.
 * @returns A element holding the JSON state.
 */
function GameProbe() {
  const location = useLocation();
  return <pre data-testid="state">{JSON.stringify(location.state)}</pre>;
}

/**
 * Renders the setup screen with a probe route at /game.
 * @returns Nothing.
 */
function renderSetup(): void {
  render(
    <I18nProvider>
      <MemoryRouter initialEntries={['/setup/cpu']}>
        <Routes>
          <Route path="/setup/cpu" element={<SetupCpuScreen />} />
          <Route path="/game" element={<GameProbe />} />
        </Routes>
      </MemoryRouter>
    </I18nProvider>,
  );
}

describe('SetupCpuScreen', () => {
  afterEach(() => {
    cleanup();
    localStorage.clear();
  });

  it('defaults to medium, random board and random modifier', () => {
    renderSetup();
    expect(screen.getByRole('button', { name: 'Medium' }).getAttribute('aria-pressed')).toBe('true');
    expect(screen.getAllByRole('button', { name: /Random/ }).every((b) => b.getAttribute('aria-pressed') === 'true')).toBe(true);
  });

  it('passes the choices to /game and remembers them', () => {
    renderSetup();
    fireEvent.click(screen.getByRole('button', { name: 'Hard' }));
    fireEvent.click(screen.getByRole('button', { name: /Diamond/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Fog' }));
    fireEvent.click(screen.getByRole('button', { name: /Poppy/ }));
    fireEvent.click(screen.getByRole('button', { name: /START GAME/ }));
    const state = parseSetupConfig(JSON.parse(screen.getByTestId('state').textContent ?? 'null'));
    expect(state).toEqual({ mode: 'cpu', blob: 'poppy', difficulty: 'hard', board: 'diamond', modifier: 'fog' });
    expect(loadCpuSetup()).toMatchObject({ difficulty: 'hard', board: 'diamond' });
  });

  it('draws board previews left-to-right', () => {
    renderSetup();
    fireEvent.click(screen.getByRole('button', { name: /Diamond/ }));
    expect(document.querySelector('svg[data-board="diamond"]')?.getAttribute('direction')).toBe('ltr');
  });
});

describe('resolveSetup', () => {
  const base = { mode: 'cpu', blob: 'goop', difficulty: 'easy', board: 'random', modifier: 'random' } as const;

  it('is deterministic for a seed and keeps explicit picks', () => {
    expect(resolveSetup(base, createRng(7))).toEqual(resolveSetup(base, createRng(7)));
    expect(resolveSetup({ ...base, board: 'gates', modifier: 'fog' }, createRng(1))).toMatchObject({ board: 'gates', modifier: 'fog' });
  });

  it('rejects malformed router state', () => {
    expect(parseSetupConfig(null)).toBeNull();
    expect(parseSetupConfig({ mode: 'cpu' })).toBeNull();
  });
});

describe('resolveSetup with random', () => {
  it('never picks the regular game: that is always an explicit choice', () => {
    const base = { mode: 'cpu', blob: 'goop', difficulty: 'easy', board: 'random', modifier: 'random' } as const;
    for (let seed = 0; seed < 200; seed++) {
      expect(resolveSetup(base, createRng(seed)).modifier).not.toBe('none');
    }
    expect(resolveSetup({ ...base, modifier: 'none' }, createRng(1)).modifier).toBe('none');
  });
});
