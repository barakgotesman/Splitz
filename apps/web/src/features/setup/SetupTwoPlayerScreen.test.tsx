// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import { I18nProvider } from '../../i18n';
import { loadTwoPlayerSetup } from '../../storage';
import { parseGameConfig, resolveGame } from '../game/gameSetup';
import { SetupTwoPlayerScreen } from './SetupTwoPlayerScreen';
import { buildTwoPlayerConfig, checkTwoPlayer } from './twoPlayer';

/**
 * Shows the router state it received, standing in for the Game screen.
 * @returns An element holding the JSON state.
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
      <MemoryRouter initialEntries={['/setup/2p']}>
        <Routes>
          <Route path="/setup/2p" element={<SetupTwoPlayerScreen />} />
          <Route path="/game" element={<GameProbe />} />
        </Routes>
      </MemoryRouter>
    </I18nProvider>,
  );
}

/**
 * Types a player's name.
 * @param label - Which name field: the nth field in document order.
 * @param index - 0 for player 1, 1 for player 2.
 * @param value - The text.
 * @returns Nothing.
 */
function typeName(index: number, value: string): void {
  fireEvent.change(screen.getAllByLabelText('Name')[index] as HTMLElement, { target: { value } });
}

describe('SetupTwoPlayerScreen', () => {
  afterEach(() => {
    cleanup();
    localStorage.clear();
  });

  it('does not start with an empty name and shows the error', () => {
    renderSetup();
    fireEvent.click(screen.getByRole('button', { name: /START DUEL/ }));
    expect(screen.queryByTestId('state')).toBeNull();
    expect(screen.getAllByRole('alert')).toHaveLength(2);
  });

  it('does not start with a name longer than 12 characters', () => {
    renderSetup();
    typeName(0, 'Dana');
    typeName(1, 'Abcdefghijklm');
    fireEvent.click(screen.getByRole('button', { name: /START DUEL/ }));
    expect(screen.queryByTestId('state')).toBeNull();
    expect(screen.getAllByRole('alert')).toHaveLength(1);
  });

  it('disables the blob the other player holds, so the blobs can never be identical', () => {
    renderSetup();
    // Defaults: player 1 Goop, player 2 Poppy.
    const taken = screen.getByRole('button', { name: 'Goop is taken by Player 1' }) as HTMLButtonElement;
    expect(taken.disabled).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Player 2: Zap' }));
    // Goop is still held by player 1; Poppy is free again for player 1.
    fireEvent.click(screen.getByRole('button', { name: 'Player 1: Poppy' }));
    expect(screen.getByRole('button', { name: 'Player 1: Poppy' }).getAttribute('aria-pressed')).toBe('true');
    expect((screen.getByRole('button', { name: 'Poppy is taken by Player 1' }) as HTMLButtonElement).disabled).toBe(true);
  });

  it('starts with the chosen state, Hebrew names included, and remembers the choices', () => {
    renderSetup();
    typeName(0, '  דנה ');
    typeName(1, 'Lior');
    fireEvent.click(screen.getByRole('button', { name: 'Player 2: Plum' }));
    fireEvent.click(screen.getByRole('button', { name: /Diamond/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Fog' }));
    fireEvent.click(screen.getByRole('button', { name: /START DUEL/ }));
    const state = parseGameConfig(JSON.parse(screen.getByTestId('state').textContent ?? 'null'));
    expect(state).toEqual({
      mode: '2p',
      names: { p1: 'דנה', p2: 'Lior' },
      blobs: { p1: 'goop', p2: 'plum' },
      board: 'diamond',
      modifier: 'fog',
    });
    expect(loadTwoPlayerSetup()).toEqual({
      names: { p1: 'דנה', p2: 'Lior' },
      blobs: { p1: 'goop', p2: 'plum' },
      board: 'diamond',
      modifier: 'fog',
    });
  });

  it('starts from the remembered choices and keeps random unresolved', () => {
    renderSetup();
    typeName(0, 'A');
    typeName(1, 'B');
    fireEvent.click(screen.getByRole('button', { name: /START DUEL/ }));
    const state = JSON.parse(screen.getByTestId('state').textContent ?? 'null') as { board: string; modifier: string };
    expect(state.board).toBe('random');
    expect(state.modifier).toBe('random');
    cleanup();
    renderSetup();
    expect((screen.getAllByLabelText('Name')[0] as HTMLInputElement).value).toBe('A');
  });
});

describe('checkTwoPlayer', () => {
  const base = {
    names: { p1: 'Dana', p2: 'Lior' },
    blobs: { p1: 'goop', p2: 'poppy' },
    board: 'random',
    modifier: 'random',
  } as const;

  it('rejects identical blobs, empty and too-long names', () => {
    expect(checkTwoPlayer(base).valid).toBe(true);
    expect(checkTwoPlayer({ ...base, blobs: { p1: 'zap', p2: 'zap' } })).toMatchObject({ blobClash: true, valid: false });
    expect(checkTwoPlayer({ ...base, names: { p1: '   ', p2: 'Lior' } }).names.p1).toBeNull();
    expect(checkTwoPlayer({ ...base, names: { p1: 'Dana', p2: 'א'.repeat(13) } }).valid).toBe(false);
    expect(buildTwoPlayerConfig({ ...base, blobs: { p1: 'zap', p2: 'zap' } })).toBeNull();
  });

  it('resolves Random only to a special rule, and only when the match starts', () => {
    const config = buildTwoPlayerConfig(base);
    expect(config).not.toBeNull();
    if (!config) return;
    expect(config.modifier).toBe('random');
    for (let seed = 0; seed < 200; seed++) {
      expect(resolveGame(config, seed).modifier).not.toBe('none');
    }
    expect(resolveGame({ ...config, modifier: 'none' }, 1).modifier).toBe('none');
  });
});
