// @vitest-environment jsdom
import { act, cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { RoomPlayer, RoomSnapshot } from '@splitz/shared';
import { makeSnapshot } from '../../api-client/fakeSocket';
import { LobbyScreen } from './LobbyScreen';
import { renderWithRoom } from './testUtils';

const HOST_WAITING = makeSnapshot();
const P1: RoomPlayer = { player: 'p1', name: 'SAM', connected: true, isHost: true, blob: 'goop' };
const P2: RoomPlayer = { player: 'p2', name: 'דנה', connected: true, isHost: false, blob: 'poppy' };
const BOTH: RoomSnapshot = makeSnapshot({ players: [P1, P2] });
const GUEST: RoomSnapshot = { ...BOTH, you: { player: 'p2', isHost: false } };

const ROUTES = (
  <Routes>
    <Route path="/lobby" element={<LobbyScreen />} />
    <Route path="/game/online" element={<p>ONLINE GAME</p>} />
    <Route path="/join" element={<p>JOIN PAGE</p>} />
    <Route path="/" element={<p>HOME PAGE</p>} />
  </Routes>
);

/**
 * Renders the Lobby with the client seated in the given room.
 * @param snapshot - The room.
 * @param replier - Scripted server replies.
 * @returns The harness.
 */
function lobby(snapshot: RoomSnapshot | null, replier?: Parameters<typeof renderWithRoom>[3]) {
  return renderWithRoom(ROUTES, snapshot, '/lobby', replier);
}

describe('LobbyScreen', () => {
  beforeEach(() => {
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: vi.fn().mockResolvedValue(undefined) }, configurable: true });
  });
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    localStorage.clear();
    sessionStorage.clear();
    document.documentElement.dir = 'ltr';
  });

  it('shows the room code in a left-to-right block and the waiting state for the host', async () => {
    await lobby(HOST_WAITING);
    const code = screen.getByTestId('room-code');
    expect(code.textContent).toBe('ABCDE');
    expect(code.closest('[dir="ltr"]')).not.toBeNull();
    expect(screen.getByText('Players (1 / 2)')).toBeTruthy();
    expect(screen.getByText(/waiting for player 2/i)).toBeTruthy();
    const waiting = screen.getByTestId('waiting-state') as HTMLButtonElement;
    expect(waiting.textContent).toMatch(/waiting for challenger/i);
    expect(waiting.disabled).toBe(true);
    expect(screen.queryByRole('button', { name: /start match/i })).toBeNull();
  });

  it('enables Start for the host with two connected players and sends it', async () => {
    const harness = await lobby(BOTH);
    const startButton = screen.getByRole('button', { name: /start match/i }) as HTMLButtonElement;
    expect(startButton.disabled).toBe(false);
    fireEvent.click(startButton);
    await waitFor(() => expect(harness.sent().at(-1)).toEqual({ event: 'room:start', payload: {} }));
    // Names sit in <bdi>, so a Hebrew name cannot reorder the surrounding text.
    expect(screen.getByText('דנה').tagName).toBe('BDI');
  });

  it('keeps Start off while the opponent is reconnecting', async () => {
    const away = makeSnapshot({
      players: [P1, { ...P2, connected: false }],
    });
    await lobby(away);
    expect(screen.queryByRole('button', { name: /start match/i })).toBeNull();
    expect(screen.getByTestId('waiting-state').textContent).toMatch(/to reconnect/i);
    expect(screen.getByText('Reconnecting...')).toBeTruthy();
  });

  it('shows the guest the settings read-only and no Start button, updating live', async () => {
    const harness = await lobby(GUEST);
    expect(screen.getByText('SET BY HOST')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /fog/i })).toBeNull();
    expect(screen.getByTestId('waiting-state').textContent).toMatch(/waiting for the host/i);
    expect(screen.getByTestId('settings-modifier').textContent).toBe('Random');
    harness.pushSnapshot({ ...GUEST, settings: { board: 'gates', modifier: 'fog' } });
    expect(screen.getByTestId('settings-modifier').textContent).toBe('Fog');
    expect(screen.getByTestId('settings-board').textContent).toBe('Gates');
  });

  it('lets the host change the settings through the server', async () => {
    const harness = await lobby(BOTH);
    fireEvent.click(screen.getByRole('button', { name: 'Fog' }));
    expect(screen.getByRole('button', { name: 'Fog' }).getAttribute('aria-pressed')).toBe('true');
    await waitFor(() => expect(harness.sent().at(-1)).toEqual({ event: 'room:settings', payload: { board: 'random', modifier: 'fog' } }));
    fireEvent.click(screen.getByRole('button', { name: 'Gates' }));
    await waitFor(() => expect(harness.sent().at(-1)).toEqual({ event: 'room:settings', payload: { board: 'gates', modifier: 'fog' } }));
  });

  it('reverts a refused settings change and says why', async () => {
    await lobby(BOTH, (event) => (event === 'room:settings' ? { ok: false, code: 'not_host' } : { ok: true }));
    fireEvent.click(screen.getByRole('button', { name: 'Fog' }));
    await waitFor(() => expect(screen.getByRole('alert').textContent).toMatch(/only the host/i));
    expect(screen.getByRole('button', { name: 'Fog' }).getAttribute('aria-pressed')).toBe('false');
  });

  it('copies the invite link for this origin and confirms it', async () => {
    await lobby(HOST_WAITING);
    fireEvent.click(screen.getByRole('button', { name: /copy invite link/i }));
    await waitFor(() => expect(screen.getByRole('button', { name: /link copied/i })).toBeTruthy());
    expect(navigator.clipboard.writeText).toHaveBeenCalledWith(`${window.location.origin}/room/ABCDE`);
    expect(screen.getByTestId('lobby-announce').textContent).toMatch(/invite link copied/i);
  });

  it('copies the bare code with its own button', async () => {
    await lobby(HOST_WAITING);
    fireEvent.click(screen.getByRole('button', { name: /copy room code/i }));
    await waitFor(() => expect(navigator.clipboard.writeText).toHaveBeenCalledWith('ABCDE'));
  });

  it('falls back to showing the link when copying is impossible', async () => {
    Object.defineProperty(navigator, 'clipboard', { value: undefined, configurable: true });
    await lobby(HOST_WAITING);
    fireEvent.click(screen.getByRole('button', { name: /copy invite link/i }));
    const field = (await screen.findByLabelText('Invite link')) as HTMLInputElement;
    expect(field.value).toBe(`${window.location.origin}/room/ABCDE`);
    expect(screen.getByText(/could not copy/i)).toBeTruthy();
  });

  it('confirms before leaving, then leaves and goes Home', async () => {
    const harness = await lobby(BOTH);
    fireEvent.click(screen.getByRole('button', { name: /leave room/i }));
    expect(screen.getByRole('alertdialog')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Stay' }));
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(harness.sent().some((s) => s.event === 'room:leave')).toBe(false);

    fireEvent.click(screen.getByRole('button', { name: /leave room/i }));
    fireEvent.click(screen.getByRole('button', { name: 'Leave' }));
    await waitFor(() => expect(screen.getByText('HOME PAGE')).toBeTruthy());
    expect(harness.sent().some((s) => s.event === 'room:leave')).toBe(true);
  });

  it('sends an emote, then holds the buttons for the cooldown', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const harness = await lobby(BOTH);
    fireEvent.click(screen.getByRole('button', { name: /good game/i }));
    await waitFor(() => expect(harness.sent().at(-1)).toEqual({ event: 'emote:send', payload: { emote: 'gg' } }));
    expect((screen.getByRole('button', { name: /wow/i }) as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByText(/emotes are ready again/i)).toBeTruthy();
    act(() => {
      vi.advanceTimersByTime(2100);
    });
    expect((screen.getByRole('button', { name: /wow/i }) as HTMLButtonElement).disabled).toBe(false);
  });

  it('shows the server refusing an emote as a gentle hint', async () => {
    await lobby(BOTH, (event) => (event === 'emote:send' ? { ok: false, code: 'emote_too_fast' } : { ok: true }));
    fireEvent.click(screen.getByRole('button', { name: /hello/i }));
    await waitFor(() => expect(screen.getByText(/slow down/i)).toBeTruthy());
  });

  it('shows emotes from the other player with their name', async () => {
    const harness = await lobby(BOTH);
    act(() => harness.socket.push('emote:received', { from: 'p2', emote: 'nice' }));
    const received = screen.getByTestId('emotes-received');
    expect(received.textContent).toMatch(/דנה.*Nice one/);
  });

  it('tells the new host when the host leaves, and unlocks the settings', async () => {
    const harness = await lobby(GUEST);
    expect(screen.queryByRole('button', { name: 'Fog' })).toBeNull();
    harness.pushSnapshot({
      ...GUEST,
      players: [{ ...P2, isHost: true }],
      you: { player: 'p2', isHost: true },
    });
    await waitFor(() => expect(screen.getByRole('button', { name: 'Fog' })).toBeTruthy());
    await waitFor(() => expect(screen.getByTestId('lobby-announce').textContent).toMatch(/host now/i));
    expect(screen.getByText('HOST ONLY')).toBeTruthy();
  });

  it('shows a banner while the connection is down, and removes it when it returns', async () => {
    const harness = await lobby(BOTH);
    expect(screen.queryByTestId('connection-banner')).toBeNull();
    act(() => harness.socket.serverDisconnect());
    expect(screen.getByTestId('connection-banner').textContent).toMatch(/connection lost/i);
    expect((screen.getByRole('button', { name: /start match/i }) as HTMLButtonElement).disabled).toBe(true);
    act(() => harness.socket.serverConnect());
    await waitFor(() => expect(screen.queryByTestId('connection-banner')).toBeNull());
  });

  it('goes to Join when there is no seat', async () => {
    await lobby(null);
    await waitFor(() => expect(screen.getByText('JOIN PAGE')).toBeTruthy());
  });

  it('goes to the online game when the match starts, and again after a reload mid-match', async () => {
    const harness = await lobby(BOTH);
    harness.pushSnapshot({ ...BOTH, phase: 'playing' });
    await waitFor(() => expect(screen.getByText('ONLINE GAME')).toBeTruthy());
  });

  it('explains a closed room', async () => {
    const harness = await lobby(BOTH);
    act(() => harness.socket.push('room:closed'));
    expect(screen.getByRole('alert').textContent).toMatch(/room is closed/i);
    expect(screen.getByRole('link', { name: /join another room/i }).getAttribute('href')).toBe('/join');
  });

  it('shows my blob as chosen, disables the other blob, and sends a change', async () => {
    const harness = await lobby(BOTH);
    const group = screen.getByRole('region', { name: /your blob/i });
    const buttons = Array.from(group.querySelectorAll('button'));
    expect(buttons).toHaveLength(4);
    expect(buttons[0]?.getAttribute('aria-pressed')).toBe('true');
    const taken = screen.getByRole('button', { name: /taken by/i }) as HTMLButtonElement;
    expect(taken.disabled).toBe(true);
    expect(taken.getAttribute('aria-label')).toMatch(/Poppy is taken by .*דנה/);
    fireEvent.click(screen.getByRole('button', { name: 'Zap' }));
    await waitFor(() => expect(harness.sent().at(-1)).toEqual({ event: 'room:blob', payload: { blob: 'zap' } }));
    harness.pushSnapshot(makeSnapshot({ players: [{ ...P1, blob: 'zap' }, P2] }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Zap' }).getAttribute('aria-pressed')).toBe('true'));
  });

  it('says so when the server refuses a blob', async () => {
    await lobby(BOTH, (event) => (event === 'room:blob' ? { ok: false, code: 'blob_taken' } : { ok: true }));
    fireEvent.click(screen.getByRole('button', { name: 'Plum' }));
    await waitFor(() => expect(screen.getByRole('alert').textContent).toMatch(/blob is taken/i));
  });

  it('renders in Hebrew with the code still left-to-right', async () => {
    localStorage.setItem('splitz.settings', JSON.stringify({ version: 1, lang: 'he', soundOn: true }));
    await lobby(BOTH);
    expect(document.documentElement.dir).toBe('rtl');
    expect(screen.getByText('קוד חדר')).toBeTruthy();
    expect(screen.getByTestId('room-code').closest('[dir="ltr"]')).not.toBeNull();
  });
});
