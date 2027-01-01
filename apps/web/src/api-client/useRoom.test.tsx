// @vitest-environment jsdom
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { saveRoomSession } from '../storage';
import { FakeSocket, makeSnapshot } from './fakeSocket';
import { RoomProvider } from './RoomProvider';
import { createRoomClient } from './roomClient';
import { useEmotes, useRoom } from './useRoom';

/**
 * A probe that prints what the hook exposes.
 * @returns The probe element.
 */
function Probe() {
  const room = useRoom();
  useEmotes((e) => {
    document.title = `${e.from}:${e.emote}`;
  });
  return (
    <div>
      <p data-testid="conn">{room.connection}</p>
      <p data-testid="code">{room.snapshot?.code ?? 'none'}</p>
      <p data-testid="players">{room.snapshot?.players.length ?? 0}</p>
      <button onClick={() => void room.createRoom('SAM')}>create</button>
    </div>
  );
}

describe('useRoom', () => {
  afterEach(() => {
    cleanup();
    sessionStorage.clear();
  });

  it('throws outside a provider', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    expect(() => render(<Probe />)).toThrow(/inside RoomProvider/);
    spy.mockRestore();
  });

  it('re-renders with the connection, snapshot updates and emotes', async () => {
    const socket = new FakeSocket();
    socket.replier = () => ({ ok: true, token: 't', snapshot: makeSnapshot() });
    const client = createRoomClient({ createSocket: () => socket });
    render(
      <RoomProvider client={client}>
        <Probe />
      </RoomProvider>,
    );
    expect(screen.getByTestId('conn').textContent).toBe('disconnected');
    expect(socket.connectCalls).toBe(0);
    await act(async () => {
      screen.getByText('create').click();
      await new Promise((r) => setTimeout(r, 5));
    });
    expect(screen.getByTestId('conn').textContent).toBe('connected');
    expect(screen.getByTestId('code').textContent).toBe('ABCDE');
    act(() => {
      socket.push('room:snapshot', makeSnapshot({ players: [...makeSnapshot().players, { player: 'p2', name: 'LEE', connected: true, isHost: false, blob: 'poppy' }] }));
    });
    expect(screen.getByTestId('players').textContent).toBe('2');
    act(() => socket.push('emote:received', { from: 'p2', emote: 'wow' }));
    expect(document.title).toBe('p2:wow');
  });

  it('connects on mount when this tab holds a seat token', async () => {
    saveRoomSession({ token: 'keep', code: 'ABCDE' });
    const socket = new FakeSocket();
    socket.replier = () => ({ ok: true, token: 'keep', snapshot: makeSnapshot() });
    const client = createRoomClient({ createSocket: () => socket });
    await act(async () => {
      render(
        <RoomProvider client={client}>
          <Probe />
        </RoomProvider>,
      );
      await new Promise((r) => setTimeout(r, 5));
    });
    expect(socket.sent[0]?.event).toBe('room:resume');
    expect(screen.getByTestId('code').textContent).toBe('ABCDE');
  });
});
