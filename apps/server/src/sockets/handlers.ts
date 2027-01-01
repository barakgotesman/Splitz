import { parseClientPayload } from '@splitz/shared';
import type { ClientToServerEvents, ServerToClientEvents } from '@splitz/shared';
import type { Server, Socket } from 'socket.io';
import { RoomError } from '../services/rooms';
import type { RoomService } from '../services/rooms';

type IoServer = Server<ClientToServerEvents, ServerToClientEvents>;
type IoSocket = Socket<ClientToServerEvents, ServerToClientEvents>;

/**
 * Connects Socket.IO events to the room service. Every payload is validated with Zod
 * before use, errors go back as codes, and after each change every seat in the room gets
 * a fresh snapshot built for it alone.
 * @param io - The Socket.IO server.
 * @param rooms - The room service.
 * @returns `tick`, to call on a timer so idle rooms and dropped seats are resolved.
 */
export function attachSocketHandlers(io: IoServer, rooms: RoomService): { tick: () => void } {
  /** Which socket and room each seat token is currently bound to. */
  const seats = new Map<string, { socketId: string; code: string }>();
  /** Which seat token each socket holds. */
  const tokenOfSocket = new Map<string, string>();

  /**
   * Sends every seat in a room its own fresh snapshot.
   * @param code - Room code.
   */
  const pushSnapshots = (code: string): void => {
    for (const token of rooms.seatTokens(code)) {
      const seat = seats.get(token);
      if (seat) io.to(seat.socketId).emit('room:snapshot', rooms.snapshot(token));
    }
  };

  /**
   * Binds a seat token to a socket, replacing any earlier socket for that seat.
   * @param token - Seat token.
   * @param socket - Socket now holding the seat.
   * @param code - Room code.
   */
  const bind = (token: string, socket: IoSocket, code: string): void => {
    seats.set(token, { socketId: socket.id, code });
    tokenOfSocket.set(socket.id, token);
  };

  /**
   * Gets the seat token of a socket.
   * @param socket - The socket.
   * @returns Its token.
   * @throws RoomError `unknown_token` when the socket has no seat.
   */
  const tokenOf = (socket: IoSocket): string => {
    const token = tokenOfSocket.get(socket.id);
    if (!token) throw new RoomError('unknown_token');
    return token;
  };

  /**
   * Runs an event: replies with an ack, then pushes snapshots. Failures become error codes.
   * @param ack - The client's callback (may be missing or not a function).
   * @param work - The work to do; returns extra ack data and the room to refresh.
   */
  const reply = (ack: unknown, work: () => { data?: object; refresh?: string[] }): void => {
    const send = typeof ack === 'function' ? (ack as (result: unknown) => void) : (): void => undefined;
    let refresh: string[] = [];
    try {
      const result = work();
      refresh = result.refresh ?? [];
      send({ ok: true, ...(result.data ?? {}) });
    } catch (error) {
      if (!(error instanceof RoomError)) console.error(error);
      send({ ok: false, code: error instanceof RoomError ? error.code : 'invalid_request' });
      return;
    }
    refresh.forEach(pushSnapshots);
  };

  /**
   * Validates a payload.
   * @param event - Event name.
   * @param payload - Untrusted payload.
   * @returns The parsed payload.
   * @throws RoomError `invalid_request` when it does not match the schema.
   */
  const parse = <E extends Parameters<typeof parseClientPayload>[0]>(
    event: E,
    payload: unknown,
  ): NonNullable<ReturnType<typeof parseClientPayload<E>>> => {
    const parsed = parseClientPayload(event, payload);
    if (!parsed) throw new RoomError('invalid_request');
    return parsed;
  };

  io.on('connection', (socket: IoSocket) => {
    socket.on('room:create', (payload, ack) =>
      reply(ack, () => {
        const { name, blob } = parse('room:create', payload);
        const { code, token } = rooms.createRoom(name, blob);
        bind(token, socket, code);
        return { data: { token, snapshot: rooms.snapshot(token) }, refresh: [code] };
      }),
    );

    socket.on('room:join', (payload, ack) =>
      reply(ack, () => {
        const { code: rawCode, name, blob } = parse('room:join', payload);
        const { code, token } = rooms.joinRoom(rawCode, name, blob);
        bind(token, socket, code);
        return { data: { token, snapshot: rooms.snapshot(token) }, refresh: [code] };
      }),
    );

    socket.on('room:resume', (payload, ack) =>
      reply(ack, () => {
        const { token } = parse('room:resume', payload);
        const snapshot = rooms.reconnect(token);
        bind(token, socket, snapshot.code);
        return { data: { token, snapshot }, refresh: [snapshot.code] };
      }),
    );

    socket.on('room:leave', (payload, ack) =>
      reply(ack, () => {
        parse('room:leave', payload);
        const token = tokenOf(socket);
        const code = seats.get(token)?.code ?? '';
        rooms.leave(token);
        seats.delete(token);
        tokenOfSocket.delete(socket.id);
        return { refresh: [code] };
      }),
    );

    socket.on('room:settings', (payload, ack) =>
      reply(ack, () => {
        const settings = parse('room:settings', payload);
        const token = tokenOf(socket);
        rooms.updateSettings(token, settings);
        return { refresh: [seats.get(token)?.code ?? ''] };
      }),
    );

    socket.on('room:blob', (payload, ack) =>
      reply(ack, () => {
        const { blob } = parse('room:blob', payload);
        const token = tokenOf(socket);
        rooms.changeBlob(token, blob);
        return { refresh: [seats.get(token)?.code ?? ''] };
      }),
    );

    socket.on('room:start', (payload, ack) =>
      reply(ack, () => {
        parse('room:start', payload);
        const token = tokenOf(socket);
        rooms.start(token);
        return { refresh: [seats.get(token)?.code ?? ''] };
      }),
    );

    socket.on('room:back-to-lobby', (payload, ack) =>
      reply(ack, () => {
        parse('room:back-to-lobby', payload);
        const token = tokenOf(socket);
        rooms.backToLobby(token);
        return { refresh: [seats.get(token)?.code ?? ''] };
      }),
    );

    socket.on('game:action', (payload, ack) =>
      reply(ack, () => {
        const { action } = parse('game:action', payload);
        const token = tokenOf(socket);
        rooms.act(token, action);
        return { refresh: [seats.get(token)?.code ?? ''] };
      }),
    );

    socket.on('emote:send', (payload, ack) =>
      reply(ack, () => {
        const { emote } = parse('emote:send', payload);
        const token = tokenOf(socket);
        const sent = rooms.emote(token, emote);
        for (const other of rooms.seatTokens(sent.code)) {
          const seat = seats.get(other);
          if (seat) io.to(seat.socketId).emit('emote:received', { from: sent.from, emote: sent.emote });
        }
        return {};
      }),
    );

    socket.on('disconnect', () => {
      const token = tokenOfSocket.get(socket.id);
      tokenOfSocket.delete(socket.id);
      const seat = token ? seats.get(token) : undefined;
      // A seat already re-bound to a newer socket (after a resume) must not be dropped.
      if (!token || !seat || seat.socketId !== socket.id) return;
      rooms.disconnect(token);
      pushSnapshots(seat.code);
    });
  });

  return {
    tick: (): void => {
      const { changed, removed } = rooms.tick();
      for (const [token, seat] of [...seats]) {
        const gone = removed.includes(seat.code) || (changed.includes(seat.code) && !rooms.seatTokens(seat.code).includes(token));
        if (!gone) continue;
        io.to(seat.socketId).emit('room:closed');
        seats.delete(token);
        tokenOfSocket.delete(seat.socketId);
      }
      changed.forEach(pushSnapshots);
    },
  };
}
