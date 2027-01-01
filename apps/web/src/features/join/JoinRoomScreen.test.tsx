// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import { RoomProvider, createRoomClient } from '../../api-client';
import { FakeSocket, makeSnapshot } from '../../api-client/fakeSocket';
import { I18nProvider } from '../../i18n';
import { loadJoinName, loadRoomSession } from '../../storage';
import { JoinRoomScreen } from './JoinRoomScreen';

/**
 * Renders the Join screen at a URL with a fake server behind it.
 * @param path - The route to start at.
 * @returns The fake socket, to script the server and read what was sent.
 */
function renderJoin(path = '/join') {
  const socket = new FakeSocket();
  const client = createRoomClient({ createSocket: () => socket, ackTimeoutMs: 100 });
  render(
    <I18nProvider>
      <RoomProvider client={client}>
        <MemoryRouter initialEntries={[path]}>
          <Routes>
            <Route path="/join" element={<JoinRoomScreen />} />
            <Route path="/room/:code" element={<JoinRoomScreen />} />
            <Route path="/lobby" element={<p>LOBBY PAGE</p>} />
          </Routes>
        </MemoryRouter>
      </RoomProvider>
    </I18nProvider>,
  );
  return socket;
}

/**
 * Types into a labelled field.
 * @param label - Label text pattern.
 * @param value - Text to enter.
 * @returns Nothing.
 */
function type(label: RegExp, value: string): void {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

describe('JoinRoomScreen', () => {
  afterEach(() => {
    cleanup();
    localStorage.clear();
    sessionStorage.clear();
    document.documentElement.dir = 'ltr';
  });

  it('prefills the code from the invite URL and keeps it Latin and left-to-right', () => {
    renderJoin('/room/k7m2p');
    const code = screen.getByLabelText(/room code/i) as HTMLInputElement;
    expect(code.value).toBe('K7M2P');
    expect(code.closest('[dir="ltr"]')).not.toBeNull();
    expect(code.maxLength).toBe(5);
  });

  it('upper-cases the typed code', () => {
    renderJoin();
    type(/room code/i, 'ab c1de');
    expect((screen.getByLabelText(/room code/i) as HTMLInputElement).value).toBe('ABC1D');
  });

  it('rejects a bad code or name without contacting the server', () => {
    const socket = renderJoin();
    fireEvent.click(screen.getByRole('button', { name: /join arena/i }));
    expect(screen.getByRole('status').textContent).toMatch(/room code is not valid/i);
    expect(screen.getByLabelText(/room code/i).getAttribute('aria-invalid')).toBe('true');
    type(/room code/i, 'ABCDE');
    fireEvent.click(screen.getByRole('button', { name: /join arena/i }));
    expect(screen.getByRole('status').textContent).toMatch(/1 to 12 characters/i);
    expect(screen.getByLabelText(/arcade name/i).getAttribute('aria-invalid')).toBe('true');
    expect(socket.sent).toHaveLength(0);
  });

  it('rejects lookalike characters in the code', () => {
    const socket = renderJoin();
    type(/room code/i, 'A0B1C');
    type(/arcade name/i, 'Sam');
    fireEvent.click(screen.getByRole('button', { name: /join arena/i }));
    expect(screen.getByRole('status').textContent).toMatch(/not valid/i);
    expect(socket.sent).toHaveLength(0);
  });

  it('joins and goes to the lobby, keeping the seat token', async () => {
    const socket = renderJoin();
    socket.replier = () => ({ ok: true, token: 'tok', snapshot: makeSnapshot() });
    type(/room code/i, 'abcde');
    type(/arcade name/i, '  Sam  ');
    fireEvent.click(screen.getByRole('button', { name: /join arena/i }));
    await waitFor(() => expect(screen.getByText('LOBBY PAGE')).toBeTruthy());
    expect(socket.sent[0]).toEqual({ event: 'room:join', payload: { code: 'ABCDE', name: 'Sam', blob: 'goop' } });
    expect(loadRoomSession()?.token).toBe('tok');
  });

  it.each([
    ['room_not_found', /no room with that code/i],
    ['room_full', /room is full/i],
    ['invalid_name', /1 to 12 characters/i],
  ])('shows a translated message for %s', async (code, text) => {
    const socket = renderJoin();
    socket.replier = () => ({ ok: false, code });
    type(/room code/i, 'ABCDE');
    type(/arcade name/i, 'Sam');
    fireEvent.click(screen.getByRole('button', { name: /join arena/i }));
    await waitFor(() => expect(screen.getByRole('status').textContent).toMatch(text));
    expect(screen.queryByText('LOBBY PAGE')).toBeNull();
  });

  it('shows a connection failure and lets the player try again', async () => {
    const socket = renderJoin();
    socket.failConnect = true;
    type(/room code/i, 'ABCDE');
    type(/arcade name/i, 'Sam');
    fireEvent.click(screen.getByRole('button', { name: /join arena/i }));
    await waitFor(() => expect(screen.getByRole('status').textContent).toMatch(/can't reach the server/i));
    expect((screen.getByRole('button', { name: /join arena/i }) as HTMLButtonElement).disabled).toBe(false);
  });

  it('disables the button while waiting for the server', async () => {
    const socket = renderJoin();
    socket.replier = () => undefined;
    type(/room code/i, 'ABCDE');
    type(/arcade name/i, 'Sam');
    fireEvent.click(screen.getByRole('button', { name: /join arena/i }));
    await waitFor(() => expect((screen.getByRole('button', { name: /joining/i }) as HTMLButtonElement).disabled).toBe(true));
  });

  it('starts in join mode with only the join fields and one primary button', () => {
    renderJoin();
    expect(screen.getByRole('tab', { name: /join with a code/i }).getAttribute('aria-selected')).toBe('true');
    expect(screen.getByLabelText(/room code/i)).toBeTruthy();
    expect(screen.queryByRole('button', { name: /host a room/i })).toBeNull();
    expect(screen.getAllByRole('button').filter((b) => b.getAttribute('role') !== 'tab')).toHaveLength(1);
  });

  it('opens the invite URL in join mode', () => {
    renderJoin('/room/ABCDE');
    expect(screen.getByRole('tab', { name: /join with a code/i }).getAttribute('aria-selected')).toBe('true');
    expect((screen.getByLabelText(/room code/i) as HTMLInputElement).value).toBe('ABCDE');
  });

  it('switches to host mode: name only, a host button and an explanation', () => {
    renderJoin();
    fireEvent.click(screen.getByRole('tab', { name: /host a new room/i }));
    expect(screen.queryByLabelText(/room code/i)).toBeNull();
    expect(screen.getByLabelText(/arcade name/i)).toBeTruthy();
    expect(screen.getByRole('button', { name: /host a room/i })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /join arena/i })).toBeNull();
    expect(screen.getByText(/invite link to share/i)).toBeTruthy();
  });

  it('hosts a room with only a name and goes to the lobby', async () => {
    const socket = renderJoin();
    socket.replier = () => ({ ok: true, token: 'host', snapshot: makeSnapshot() });
    fireEvent.click(screen.getByRole('tab', { name: /host a new room/i }));
    fireEvent.click(screen.getByRole('button', { name: /host a room/i }));
    expect(screen.getByRole('status').textContent).toMatch(/1 to 12 characters/i);
    expect(socket.sent).toHaveLength(0);
    type(/arcade name/i, 'Sam');
    fireEvent.click(screen.getByRole('button', { name: /host a room/i }));
    await waitFor(() => expect(screen.getByText('LOBBY PAGE')).toBeTruthy());
    expect(socket.sent[0]).toEqual({ event: 'room:create', payload: { name: 'Sam', blob: 'goop' } });
  });

  it('never asks for a code in host mode', async () => {
    const socket = renderJoin();
    fireEvent.click(screen.getByRole('tab', { name: /host a new room/i }));
    type(/arcade name/i, 'Sam');
    fireEvent.click(screen.getByRole('button', { name: /host a room/i }));
    expect(screen.queryByText(/room code is not valid/i)).toBeNull();
    await waitFor(() => expect(socket.sent).toHaveLength(1));
  });

  it('shows a connection failure in host mode and lets the player retry', async () => {
    const socket = renderJoin();
    socket.failConnect = true;
    fireEvent.click(screen.getByRole('tab', { name: /host a new room/i }));
    type(/arcade name/i, 'Sam');
    fireEvent.click(screen.getByRole('button', { name: /host a room/i }));
    await waitFor(() => expect(screen.getByRole('status').textContent).toMatch(/can't reach the server/i));
    expect((screen.getByRole('button', { name: /host a room/i }) as HTMLButtonElement).disabled).toBe(false);
  });

  it('keeps the typed name when switching modes and clears the error', () => {
    renderJoin();
    type(/arcade name/i, 'Sam');
    fireEvent.click(screen.getByRole('button', { name: /join arena/i }));
    expect(screen.getByRole('status').textContent).toMatch(/not valid/i);
    fireEvent.click(screen.getByRole('tab', { name: /host a new room/i }));
    expect((screen.getByLabelText(/arcade name/i) as HTMLInputElement).value).toBe('Sam');
    expect(screen.getByRole('status').textContent).toBe('');
  });

  it('remembers the name after a successful host and prefills it next time', async () => {
    const socket = renderJoin();
    socket.replier = () => ({ ok: true, token: 'host', snapshot: makeSnapshot() });
    fireEvent.click(screen.getByRole('tab', { name: /host a new room/i }));
    type(/arcade name/i, '  Sam ');
    fireEvent.click(screen.getByRole('button', { name: /host a room/i }));
    await waitFor(() => expect(screen.getByText('LOBBY PAGE')).toBeTruthy());
    expect(loadJoinName()).toBe('Sam');
    cleanup();
    renderJoin('/room/ABCDE');
    expect((screen.getByLabelText(/arcade name/i) as HTMLInputElement).value).toBe('Sam');
  });

  it('ignores a corrupt remembered name', () => {
    localStorage.setItem('splitz.join.name', '{nope');
    renderJoin();
    expect((screen.getByLabelText(/arcade name/i) as HTMLInputElement).value).toBe('');
  });

  it('moves between tabs with the arrow keys, Home and End, with one tab stop', () => {
    renderJoin();
    const joinTab = screen.getByRole('tab', { name: /join with a code/i });
    const hostTab = screen.getByRole('tab', { name: /host a new room/i });
    expect(joinTab.getAttribute('tabindex')).toBe('0');
    expect(hostTab.getAttribute('tabindex')).toBe('-1');
    fireEvent.keyDown(joinTab, { key: 'ArrowRight' });
    expect(hostTab.getAttribute('aria-selected')).toBe('true');
    expect(document.activeElement).toBe(hostTab);
    fireEvent.keyDown(hostTab, { key: 'ArrowRight' });
    expect(joinTab.getAttribute('aria-selected')).toBe('true');
    fireEvent.keyDown(joinTab, { key: 'End' });
    expect(hostTab.getAttribute('aria-selected')).toBe('true');
    fireEvent.keyDown(hostTab, { key: 'Home' });
    expect(joinTab.getAttribute('aria-selected')).toBe('true');
    fireEvent.keyDown(joinTab, { key: 'ArrowLeft' });
    expect(hostTab.getAttribute('aria-selected')).toBe('true');
  });

  it('reverses the arrow keys in a right-to-left page', () => {
    localStorage.setItem('splitz.settings', JSON.stringify({ version: 1, lang: 'he', soundOn: true }));
    renderJoin();
    const joinTab = screen.getByRole('tab', { name: /הצטרפות עם קוד/ });
    const hostTab = screen.getByRole('tab', { name: /פתיחת חדר חדש/ });
    fireEvent.keyDown(joinTab, { key: 'ArrowLeft' });
    expect(hostTab.getAttribute('aria-selected')).toBe('true');
  });

  it('shows Hebrew host mode with the name field only', () => {
    localStorage.setItem('splitz.settings', JSON.stringify({ version: 1, lang: 'he', soundOn: true }));
    renderJoin();
    fireEvent.click(screen.getByRole('tab', { name: /פתיחת חדר חדש/ }));
    expect(screen.getByRole('button', { name: /פתיחת חדר/ })).toBeTruthy();
    expect(screen.queryByLabelText(/קוד חדר/)).toBeNull();
  });

  it('shows Hebrew text while the code stays left-to-right', async () => {
    localStorage.setItem('splitz.settings', JSON.stringify({ version: 1, lang: 'he', soundOn: true }));
    const socket = renderJoin('/room/ABCDE');
    socket.replier = () => ({ ok: false, code: 'room_full' });
    expect(document.documentElement.dir).toBe('rtl');
    type(/שם/, 'דני');
    fireEvent.click(screen.getByRole('button', { name: /כניסה לזירה/ }));
    await waitFor(() => expect(screen.getByRole('status').textContent).toContain('החדר מלא'));
    expect((screen.getByLabelText(/קוד חדר/) as HTMLInputElement).closest('[dir="ltr"]')).not.toBeNull();
  });
});
