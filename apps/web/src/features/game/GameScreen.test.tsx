// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { I18nProvider } from '../../i18n';
import type { BoardCanvasProps } from '../../rendering';
import { computeAiAction } from '../../workers';
import type { AiEngine } from '../../workers';
import { GameScreen } from './GameScreen';
import { parseResultState } from './gameSetup';
import type { GameConfig } from './types';

// three.js needs WebGL, which jsdom does not have. The real canvas is replaced by a grid of buttons that
// report taps the same way (the pixel hit test has its own unit test).
vi.mock('../../rendering', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../rendering')>();
  /**
   * Stands in for the WebGL board: one button per square.
   * @param props - Board props.
   * @param props.scene - Scene to show.
   * @param props.onCellTap - Tap callback.
   * @param props.describeCell - Describes a square.
   * @returns The fake board.
   */
  function FakeBoard({ scene, onCellTap, describeCell }: BoardCanvasProps) {
    return (
      <div data-testid="board">
        {scene.cells.map((cell, index) => {
          const at = { row: Math.floor(index / 7), col: index % 7 };
          return (
            <button
              key={index}
              type="button"
              data-cell={`${at.row},${at.col}`}
              data-highlight={cell.highlight}
              data-terrain={cell.terrain}
              aria-label={describeCell(at)}
              onClick={() => onCellTap(at)}
            />
          );
        })}
      </div>
    );
  }
  return { ...actual, BoardCanvas: FakeBoard };
});

const engine: AiEngine = {
  choose: (request) => Promise.resolve(computeAiAction({ ...request, id: 1 })),
  dispose: () => undefined,
};

/**
 * Shows the router state it received, standing in for the Result screen.
 * @returns The probe element.
 */
function ResultProbe() {
  const location = useLocation();
  return <pre data-testid="result">{JSON.stringify(location.state)}</pre>;
}

/**
 * Renders the Game route with a router state.
 * @param state - The `location.state` of `/game`.
 * @returns Nothing.
 */
function renderGame(state: unknown): void {
  render(
    <I18nProvider>
      <MemoryRouter initialEntries={[{ pathname: '/game', state }]}>
        <Routes>
          <Route path="/" element={<div data-testid="home">home</div>} />
          <Route path="/game" element={<GameScreen createEngine={() => engine} />} />
          <Route path="/result" element={<ResultProbe />} />
        </Routes>
      </MemoryRouter>
    </I18nProvider>,
  );
}

/**
 * Taps a square of the fake board.
 * @param row - Row.
 * @param col - Column.
 * @returns Nothing.
 */
function tap(row: number, col: number): void {
  fireEvent.click(document.querySelector(`[data-cell="${row},${col}"]`) as Element);
}

/**
 * Builds a vs-computer setup on Open Floor.
 * @param modifier - The modifier choice.
 * @returns The config.
 */
const cpu = (modifier: GameConfig['modifier']): GameConfig => ({
  mode: 'cpu',
  blob: 'goop',
  difficulty: 'easy',
  board: 'open-floor',
  modifier,
});

describe('GameScreen', () => {
  afterEach(() => {
    cleanup();
    localStorage.clear();
  });

  it('goes Home when opened without a valid setup', () => {
    renderGame(null);
    expect(screen.getByTestId('home')).toBeTruthy();
  });

  it('shows the Modifier Reveal first and starts the match on ENTER ARENA', () => {
    renderGame(cpu('fog'));
    expect(screen.getByText('MODIFIER REEL')).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'How Fog works' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /ENTER ARENA/ }));
    expect(screen.getByTestId('board')).toBeTruthy();
    expect(screen.getByTestId('modifier-chip').textContent).toBe('Fog');
  });

  it('skips the reveal for a regular game and says so', () => {
    renderGame(cpu('none'));
    expect(screen.queryByText('MODIFIER REEL')).toBeNull();
    expect(screen.getByTestId('modifier-chip').textContent).toBe('Regular game');
  });

  it('plays a move: select, see split and jump targets, move, and the computer answers', async () => {
    renderGame(cpu('none'));
    expect(screen.getByTestId('status-line').textContent).toMatch(/Your turn/);
    tap(0, 0);
    expect(document.querySelector('[data-cell="1,1"]')?.getAttribute('data-highlight')).toBe('split');
    expect(document.querySelector('[data-cell="2,2"]')?.getAttribute('data-highlight')).toBe('jump');
    expect(document.querySelector('[data-cell="0,0"]')?.getAttribute('data-highlight')).toBe('selected');
    tap(1, 1);
    expect(screen.getByTestId('score-p1').textContent).toContain('3');
    expect(screen.getByTestId('status-line').textContent).toMatch(/computer is thinking/);
    await waitFor(() => expect(screen.getByTestId('status-line').textContent).toMatch(/Your turn/), { timeout: 3000 });
  });

  it('describes squares for screen readers', () => {
    renderGame(cpu('none'));
    expect(document.querySelector('[data-cell="0,0"]')?.getAttribute('aria-label')).toBe('A1: your piece');
    expect(document.querySelector('[data-cell="0,6"]')?.getAttribute('aria-label')).toBe('G1: enemy piece');
    expect(document.querySelector('[data-cell="3,3"]')?.getAttribute('aria-label')).toBe('D4: empty');
  });

  it('Power Cards: the tray plays Block and then offers nothing more this turn', () => {
    renderGame(cpu('power-cards'));
    fireEvent.click(screen.getByRole('button', { name: /ENTER ARENA/ }));
    const block = screen.getByRole('button', { name: 'Block' });
    fireEvent.click(block);
    expect(block.getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByTestId('status-line').textContent).toMatch(/Block/);
    tap(3, 3);
    expect(document.querySelector('[data-cell="3,3"]')?.getAttribute('data-terrain')).toBe('wall');
    expect((screen.getByRole('button', { name: 'Shield' }) as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByRole('button', { name: /Block \(already used\)/ })).toBeTruthy();
    expect(screen.getByTestId('notice').textContent).toBe('Card played by You: Block');
  });

  it('Shifting Floor: shows the countdown', () => {
    renderGame(cpu('shifting-floor'));
    fireEvent.click(screen.getByRole('button', { name: /ENTER ARENA/ }));
    expect(screen.getByTestId('floor-countdown').textContent).toContain('Floor shifts in 6 turns');
  });

  it('Secret Moves: the move is only played after LOCK IN MOVE', async () => {
    renderGame(cpu('secret-moves'));
    fireEvent.click(screen.getByRole('button', { name: /ENTER ARENA/ }));
    const lock = screen.getByRole('button', { name: /LOCK IN MOVE/ }) as HTMLButtonElement;
    expect(lock.disabled).toBe(true);
    tap(0, 0);
    tap(1, 1);
    expect(lock.disabled).toBe(false);
    expect(screen.getByTestId('score-p1').textContent).toContain('2');
    fireEvent.click(lock);
    await waitFor(() => expect(screen.getByTestId('notice').textContent).toMatch(/^Revealed: /), { timeout: 3000 });
  });

  it('Fog: shows the opponent score as hidden and fog squares', () => {
    renderGame(cpu('fog'));
    fireEvent.click(screen.getByRole('button', { name: /ENTER ARENA/ }));
    expect(screen.getByTestId('score-p2').textContent).toContain('?');
    expect(document.querySelector('[data-terrain="fog"]')).not.toBeNull();
  });

  it('asks before leaving, and keeps playing on cancel', () => {
    renderGame(cpu('none'));
    fireEvent.click(screen.getByRole('button', { name: /Menu/ }));
    expect(screen.getByRole('alertdialog')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Keep playing' }));
    expect(screen.queryByRole('alertdialog')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /Menu/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Leave' }));
    expect(screen.getByTestId('home')).toBeTruthy();
  });

  it('forfeit confirms, then navigates to /result with a typed result state', async () => {
    const config = cpu('none');
    renderGame(config);
    fireEvent.click(screen.getByRole('button', { name: /Forfeit/ }));
    fireEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Forfeit' }));
    const probe = await screen.findByTestId('result');
    const state = parseResultState(JSON.parse(probe.textContent ?? 'null'));
    expect(state).not.toBeNull();
    expect(state?.config).toEqual(config);
    expect(state?.modifier).toBe('none');
    expect(state?.board).toBe('open-floor');
    expect(state?.outcome).toEqual({ winner: 'p2', p1: 2, p2: 2 });
  });

  it('shows the hand-over screen before a same-device Fog turn and hides the board behind it', () => {
    renderGame({
      mode: '2p',
      names: { p1: 'Dana', p2: 'Lior' },
      blobs: { p1: 'goop', p2: 'blaze' },
      board: 'open-floor',
      modifier: 'fog',
    });
    fireEvent.click(screen.getByRole('button', { name: /ENTER ARENA/ }));
    expect(screen.getByRole('dialog', { name: 'Pass the device' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /READY/ }));
    expect(screen.queryByRole('dialog')).toBeNull();
    // Only player 1's view: player 2's corner is in fog, so no enemy piece is describable.
    expect(document.querySelector('[data-cell="0,6"]')?.getAttribute('aria-label')).toBe('G1: hidden in fog');
  });
});
