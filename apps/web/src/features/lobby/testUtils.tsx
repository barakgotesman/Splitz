import { act, render } from '@testing-library/react';
import type { ReactNode } from 'react';
import { MemoryRouter } from 'react-router-dom';
import type { RoomSnapshot } from '@splitz/shared';
import { RoomProvider, createRoomClient } from '../../api-client';
import { FakeSocket } from '../../api-client/fakeSocket';
import type { FakeReplier } from '../../api-client/fakeSocket';
import { I18nProvider } from '../../i18n';

/** A seated test session: the fake server and a way to push new snapshots to the client. */
export interface RoomHarness {
  readonly socket: FakeSocket;
  /** Server side: sends a new snapshot to the client, inside `act`. */
  readonly pushSnapshot: (snapshot: RoomSnapshot) => void;
  /** The events the client sent, in order. */
  readonly sent: () => readonly { event: string; payload: unknown }[];
}

/**
 * Renders routes inside the providers with the client already seated in a room (as after Join),
 * against a scripted fake server.
 * @param routes - The `<Routes>` to render.
 * @param snapshot - The snapshot the seat starts with; null renders without a seat.
 * @param path - The route to start at.
 * @param replier - How the fake server answers events after the seat is taken.
 * @returns The harness.
 */
export async function renderWithRoom(
  routes: ReactNode,
  snapshot: RoomSnapshot | null,
  path: string,
  replier: FakeReplier = () => ({ ok: true }),
): Promise<RoomHarness> {
  const socket = new FakeSocket();
  const client = createRoomClient({ createSocket: () => socket, ackTimeoutMs: 100 });
  if (snapshot) {
    socket.replier = () => ({ ok: true, token: 'tok', snapshot });
    await client.joinRoom(snapshot.code, 'SAM');
  }
  socket.replier = replier;
  render(
    <I18nProvider>
      <RoomProvider client={client}>
        <MemoryRouter initialEntries={[path]}>{routes}</MemoryRouter>
      </RoomProvider>
    </I18nProvider>,
  );
  return {
    socket,
    pushSnapshot: (next) => act(() => socket.push('room:snapshot', next)),
    sent: () => socket.sent.filter((s) => s.event !== 'room:join'),
  };
}
