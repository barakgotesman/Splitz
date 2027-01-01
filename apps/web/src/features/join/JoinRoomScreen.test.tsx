// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import { RoomProvider, createRoomClient } from '../../api-client';
import { FakeSocket, makeSnapshot } from '../../api-client/fakeSocket';
import { I18nProvider } from '../../i18n';
import { loadRoomSession } from '../../storage';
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

  it('disables the buttons while waiting for the server', async () => {
    const socket = renderJoin();
    socket.replier = () => undefined;
    type(/room code/i, 'ABCDE');
    type(/arcade name/i, 'Sam');
    fireEvent.click(screen.getByRole('button', { name: /join arena/i }));
    await waitFor(() => expect(screen.getByRole('button', { name: /joining/i })).toBeTruthy());
    expect((screen.getByRole('button', { name: /create a room/i }) as HTMLButtonElement).disabled).toBe(true);
  });

  it('creates a room with only a name', async () => {
    const socket = renderJoin();
    socket.replier = () => ({ ok: true, token: 'host', snapshot: makeSnapshot() });
    fireEvent.click(screen.getByRole('button', { name: /create a room/i }));
    expect(screen.getByRole('status').textContent).toMatch(/1 to 12 characters/i);
    type(/arcade name/i, 'Sam');
    fireEvent.click(screen.getByRole('button', { name: /create a room/i }));
    await waitFor(() => expect(screen.getByText('LOBBY PAGE')).toBeTruthy());
    expect(socket.sent[0]).toEqual({ event: 'room:create', payload: { name: 'Sam', blob: 'goop' } });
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
