// @vitest-environment jsdom
import { act, cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { BoardCanvasProps } from '../../rendering';
import { makeSnapshot } from '../../api-client/fakeSocket';
import { renderWithRoom } from '../lobby/testUtils';
import { OnlineGameScreen } from './OnlineGameScreen';
import { matchAfter, snapshotFor } from './testSnapshots';

// three.js needs WebGL, which jsdom lacks: the canvas becomes one button per square that reports taps.
vi.mock('../../rendering', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../rendering')>();
  /**
   * Stands in for the WebGL board.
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
            <button key={index} type="button" data-cell={`${at.row},${at.col}`} data-terrain={cell.terrain} aria-label={describeCell(at)} onClick={() => onCellTap(at)} />
          );
        })}
      </div>
    );
  }
  return { ...actual, BoardCanvas: FakeBoard };
});

const ROUTES = (
  <Routes>
    <Route path="/game/online" element={<OnlineGameScreen />} />
    <Route path="/lobby" element={<p>LOBBY PAGE</p>} />
    <Route path="/join" element={<p>JOIN PAGE</p>} />
    <Route path="/" element={<p>HOME PAGE</p>} />
  </Routes>
);

const MOVE = { type: 'move', move: { from: { row: 0, col: 0 }, to: { row: 1, col: 1 } } } as const;

/**
 * Renders the online game route for a snapshot.
 * @param snapshot - The seat's snapshot.
 * @returns The harness.
 */
function game(snapshot: ReturnType<typeof snapshotFor> | null) {
  return renderWithRoom(ROUTES, snapshot, '/game/online');
}

/**
 * Taps a square of the fake board.
 * @param row - Row.
 * @param col - Column.
 * @returns Nothing.
 */
function tap(row: number, col: number): void {
  fireEvent.click(document.querySelector(`[data-cell="${row},${col}"]`) as HTMLElement);
}

describe('OnlineGameScreen', () => {
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    localStorage.clear();
    sessionStorage.clear();
    document.documentElement.dir = 'ltr';
  });

  it('shows the board and sends the move of the player to move', async () => {
    const harness = await game(snapshotFor(matchAfter('none'), 'p1'));
    expect(screen.getByTestId('status-line').textContent).toMatch(/your turn/i);
    tap(0, 0);
    tap(1, 1);
    await waitFor(() => expect(harness.sent().at(-1)).toEqual({ event: 'game:action', payload: { action: MOVE } }));
  });

  it("shows the opponent's turn and ignores taps", async () => {
    const harness = await game(snapshotFor(matchAfter('none'), 'p2'));
    expect(screen.getByTestId('status-line').textContent).toMatch(/is playing/);
    expect(screen.getByTestId('score-p1').getAttribute('data-active')).toBe('true');
    tap(0, 6);
    tap(1, 5);
    expect(harness.sent().some((s) => s.event === 'game:action')).toBe(false);
  });

  it('follows the server: a new snapshot hands the turn over', async () => {
    const harness = await game(snapshotFor(matchAfter('none'), 'p2'));
    harness.pushSnapshot(snapshotFor(matchAfter('none', [['p1', MOVE]]), 'p2'));
    expect(screen.getByTestId('status-line').textContent).toMatch(/your turn/i);
    expect(screen.getByTestId('score-p1').textContent).toContain('3');
  });

  it('shows the modifier reveal first, then the board', async () => {
    await game(snapshotFor(matchAfter('fog'), 'p1'));
    expect(screen.getByText(/enter arena/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /enter arena/i }));
    expect(screen.getByTestId('board')).toBeTruthy();
    expect(screen.getByTestId('modifier-chip').textContent).toBe('Fog');
  });

  it('Fog: draws fogged squares and hides the opponent score', async () => {
    await game(snapshotFor(matchAfter('fog'), 'p1'));
    fireEvent.click(screen.getByRole('button', { name: /enter arena/i }));
    expect(document.querySelectorAll('[data-terrain="fog"]').length).toBeGreaterThan(0);
    expect(screen.getByTestId('score-p2').textContent).toContain('?');
  });

  it('Secret Moves: the choice is sent only on lock in, and a locked seat shows the wait', async () => {
    const harness = await game(snapshotFor(matchAfter('secret-moves'), 'p1'));
    fireEvent.click(screen.getByRole('button', { name: /enter arena/i }));
    tap(0, 0);
    tap(1, 1);
    expect(harness.sent().some((s) => s.event === 'game:action')).toBe(false);
    fireEvent.click(screen.getByRole('button', { name: /lock in move/i }));
    await waitFor(() => expect(harness.sent().at(-1)).toEqual({ event: 'game:action', payload: { action: MOVE } }));
    harness.pushSnapshot(snapshotFor(matchAfter('secret-moves', [['p1', MOVE]]), 'p1'));
    expect(screen.getByTestId('status-line').textContent).toMatch(/waiting for/i);
    expect(screen.getByTestId('score-p1').textContent).toMatch(/locked in/i);
  });

  it('Power Cards: shows the cards and sends a card', async () => {
    const harness = await game(snapshotFor(matchAfter('power-cards'), 'p1'));
    fireEvent.click(screen.getByRole('button', { name: /enter arena/i }));
    fireEvent.click(screen.getByRole('button', { name: /double/i }));
    await waitFor(() => expect(harness.sent().at(-1)).toEqual({ event: 'game:action', payload: { action: { type: 'card', play: { card: 'double' } } } }));
  });

  it('shows a server refusal of an action', async () => {
    await renderWithRoom(ROUTES, snapshotFor(matchAfter('none'), 'p1'), '/game/online', (event) =>
      event === 'game:action' ? { ok: false, code: 'invalid_action' } : { ok: true },
    );
    tap(0, 0);
    tap(1, 1);
    await waitFor(() => expect(screen.getByTestId('action-error').textContent).toMatch(/not allowed/i));
  });

  it('warns while the opponent is away and while the connection is down', async () => {
    const away = snapshotFor(matchAfter('none'), 'p1', {
      players: [
        { player: 'p1', name: 'Alex', connected: true, isHost: true, blob: 'goop' },
        { player: 'p2', name: 'Dana', connected: false, isHost: false, blob: 'poppy' },
      ],
    });
    const harness = await game(away);
    expect(screen.getByTestId('opponent-away').textContent).toMatch(/lost the connection/i);
    act(() => harness.socket.serverDisconnect());
    expect(screen.getByTestId('connection-banner')).toBeTruthy();
  });

  it('asks before leaving, then leaves (a forfeit on the server) and goes Home', async () => {
    const harness = await game(snapshotFor(matchAfter('none'), 'p1'));
    fireEvent.click(screen.getByRole('button', { name: /^leave/i }));
    fireEvent.click(screen.getByRole('button', { name: /keep playing/i }));
    expect(harness.sent().some((s) => s.event === 'room:leave')).toBe(false);
    fireEvent.click(screen.getByRole('button', { name: /^leave/i }));
    fireEvent.click(screen.getByRole('button', { name: /forfeit and leave/i }));
    await waitFor(() => expect(screen.getByText('HOME PAGE')).toBeTruthy());
    expect(harness.sent().some((s) => s.event === 'room:leave')).toBe(true);
  });

  it('shows the result after a forfeit, with Back to lobby for the host only', async () => {
    const finished = snapshotFor(matchAfter('none'), 'p1', { phase: 'finished', result: { winner: 'p1', reason: 'forfeit', leaver: { player: 'p2', name: 'דנה' } }, resolved: { board: 'gates', modifier: 'none' } });
    const harness = await game(finished);
    expect(screen.getByTestId('result-banner').textContent).toMatch(/you win/i);
    expect(screen.getByTestId('result-banner').textContent).toMatch(/דנה.*left the match/i);
    expect(screen.getByTestId('result-board').textContent).toBe('Gates');
    fireEvent.click(screen.getByRole('button', { name: /back to lobby/i }));
    await waitFor(() => expect(harness.sent().at(-1)).toEqual({ event: 'room:back-to-lobby', payload: {} }));
    // The server then sends the room back in its lobby phase and both screens move there.
    harness.pushSnapshot(makeSnapshot());
    await waitFor(() => expect(screen.getByText('LOBBY PAGE')).toBeTruthy());
  });

  it('shows the guest a waiting note instead of Back to lobby, and a loss as such', async () => {
    await game(snapshotFor(matchAfter('none'), 'p2', { phase: 'finished', result: { winner: 'p1', reason: 'normal', leaver: null } }));
    await waitFor(() => expect(screen.getByTestId('result-banner')).toBeTruthy(), { timeout: 3000 });
    expect(screen.getByTestId('result-banner').getAttribute('data-tone')).toBe('lose');
    expect(screen.queryByRole('button', { name: /back to lobby/i })).toBeNull();
    expect(screen.getByTestId('waiting-host').textContent).toMatch(/waiting for the host/i);
  });

  it('shows a draw', async () => {
    await game(snapshotFor(matchAfter('none'), 'p1', { phase: 'finished', result: { winner: 'draw', reason: 'forfeit', leaver: null } }));
    expect(screen.getByTestId('result-banner').getAttribute('data-tone')).toBe('draw');
  });

  it('goes back to the lobby when the room returns there, and to Join without a seat', async () => {
    const harness = await game(snapshotFor(matchAfter('none'), 'p1'));
    harness.pushSnapshot(makeSnapshot());
    await waitFor(() => expect(screen.getByText('LOBBY PAGE')).toBeTruthy());
    cleanup();
    await game(null);
    await waitFor(() => expect(screen.getByText('JOIN PAGE')).toBeTruthy());
  });

  it('renders in Hebrew with the board left-to-right', async () => {
    localStorage.setItem('splitz.settings', JSON.stringify({ version: 1, lang: 'he', soundOn: true }));
    await game(snapshotFor(matchAfter('none'), 'p1'));
    expect(document.documentElement.dir).toBe('rtl');
    expect(screen.getByTestId('board').closest('[dir="ltr"]')).not.toBeNull();
    expect(screen.getByTestId('status-line').textContent).toContain('התור שלכם');
  });
});
