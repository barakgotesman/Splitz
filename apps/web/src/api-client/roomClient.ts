import type { Action, BlobId, EmoteId, RoomSettings, RoomSnapshot } from '@splitz/shared';
import { clearRoomSession, loadCpuSetup, loadRoomSession, saveRoomSession } from '../storage';
import { CLIENT_CONFIG } from './config';
import { isLegacySnapshot, parseAck, parseEmote, parseSnapshot } from './parse';
import type {
  ClientErrorCode,
  EmoteEvent,
  RealtimeSocket,
  Result,
  RoomClient,
  RoomClientState,
  SocketFactory,
} from './types';

/** Options for `createRoomClient`. */
export interface RoomClientOptions {
  /** Makes the socket. Production passes `createSocketIoSocket`; tests pass a fake. */
  readonly createSocket: SocketFactory;
  /** Server URL; empty or omitted means the page's own origin. */
  readonly serverUrl?: string;
  /** Overrides `CLIENT_CONFIG.ackTimeoutMs`. */
  readonly ackTimeoutMs?: number;
}

/** A caller waiting for the socket to come up. */
interface ConnectWaiter {
  readonly resolve: (result: Result) => void;
  readonly timer: ReturnType<typeof setTimeout>;
}

const OK: Result = { ok: true, value: undefined };

/**
 * Builds a failed result.
 * @param code - The error code.
 * @returns A failure `Result`.
 */
function fail(code: ClientErrorCode): { readonly ok: false; readonly code: ClientErrorCode } {
  return { ok: false, code };
}

/**
 * Creates the online client: one socket, the current room snapshot, and a typed call per event.
 * It holds the seat token in `storage/` so a dropped connection or a reload can take the seat back
 * within the server's grace period. The socket is created on first use.
 * @param options - Socket factory and tunables.
 * @returns The client.
 */
export function createRoomClient(options: RoomClientOptions): RoomClient {
  const { createSocket, serverUrl = '', ackTimeoutMs = CLIENT_CONFIG.ackTimeoutMs } = options;

  let socket: RealtimeSocket | null = null;
  let state: RoomClientState = {
    connection: 'disconnected',
    snapshot: null,
    resuming: loadRoomSession() !== null,
    closed: false,
    legacyServer: false,
  };
  const listeners = new Set<() => void>();
  const emoteListeners = new Set<(event: EmoteEvent) => void>();
  let waiters: ConnectWaiter[] = [];
  /** Create or join calls in flight. While one runs, a reconnect must not resume an older seat over it. */
  let seatCalls = 0;
  let resumeInFlight: Promise<Result<RoomSnapshot>> | null = null;
  let userClosed = false;

  /**
   * Replaces the state and tells subscribers. A new object each time keeps `useSyncExternalStore` honest.
   * @param patch - Fields to change.
   * @returns Nothing.
   */
  function setState(patch: Partial<RoomClientState>): void {
    state = { ...state, ...patch };
    listeners.forEach((listener) => listener());
  }

  /**
   * Answers everyone waiting for the socket.
   * @param result - Success when connected, or the failure.
   * @returns Nothing.
   */
  function settleWaiters(result: Result): void {
    const pending = waiters;
    waiters = [];
    pending.forEach((waiter) => {
      clearTimeout(waiter.timer);
      waiter.resolve(result);
    });
  }

  /**
   * Tries to take the stored seat back after a (re)connect.
   * @returns Nothing.
   */
  function autoResume(): void {
    if (loadRoomSession() && seatCalls === 0) void resume();
  }

  /**
   * Creates the socket once and wires its events.
   * @returns The socket.
   */
  function ensureSocket(): RealtimeSocket {
    if (socket) return socket;
    const created = createSocket(serverUrl);
    socket = created;
    created.on('connect', () => {
      setState({ connection: 'connected' });
      settleWaiters(OK);
      autoResume();
    });
    created.on('disconnect', (reason) => {
      setState({ connection: 'disconnected' });
      // The server closing the socket is not retried by Socket.IO itself; a user close is final.
      if (reason === 'io server disconnect' && !userClosed) {
        setState({ connection: 'connecting' });
        created.connect();
      }
    });
    created.on('connect_error', () => {
      // Socket.IO keeps retrying, so we are still "connecting". Callers waiting get a clean failure.
      setState({ connection: 'connecting' });
      settleWaiters(fail('connection_failed'));
    });
    created.on('room:snapshot', (value) => {
      const snapshot = parseSnapshot(value);
      if (snapshot && isLegacySnapshot(value)) setState({ legacyServer: true });
      // A snapshot only matters while we hold (or are taking) a seat; a late one after leaving is dropped.
      if (snapshot && (seatCalls > 0 || loadRoomSession())) setState({ snapshot, closed: false });
    });
    created.on('emote:received', (value) => {
      const emote = parseEmote(value);
      if (emote) emoteListeners.forEach((listener) => listener(emote));
    });
    created.on('room:closed', () => {
      clearRoomSession();
      setState({ snapshot: null, resuming: false, closed: true });
    });
    return created;
  }

  /**
   * Opens the socket if needed.
   * @returns Nothing.
   */
  function connect(): void {
    const s = ensureSocket();
    userClosed = false;
    if (s.connected) return;
    setState({ connection: 'connecting' });
    s.connect();
  }

  /**
   * Waits until the socket is connected, opening it if needed.
   * @returns Success, or `connection_failed`.
   */
  function whenConnected(): Promise<Result> {
    const s = ensureSocket();
    if (s.connected) return Promise.resolve(OK);
    return new Promise<Result>((resolve) => {
      const timer = setTimeout(() => {
        waiters = waiters.filter((w) => w.timer !== timer);
        resolve(fail('connection_failed'));
      }, ackTimeoutMs);
      waiters.push({ resolve, timer });
      connect();
    });
  }

  /**
   * Sends an event and waits for its ack.
   * @param event - Event name.
   * @param payload - Event payload.
   * @returns The raw reply, or `timeout` when the server does not answer in time.
   */
  function request(event: string, payload: unknown): Promise<{ ok: true; reply: unknown } | { ok: false; code: 'timeout' }> {
    return new Promise((resolve) => {
      const timer = setTimeout(() => resolve({ ok: false, code: 'timeout' }), ackTimeoutMs);
      ensureSocket().emit(event, payload, (reply) => {
        clearTimeout(timer);
        resolve({ ok: true, reply });
      });
    });
  }

  /**
   * Runs an event that answers with a seat (create, join, resume).
   * @param event - Event name.
   * @param payload - Event payload.
   * @returns The seat's snapshot, or a failure. Nothing is stored here.
   */
  async function seatRequest(
    event: string,
    payload: unknown,
  ): Promise<{ ok: true; token: string; snapshot: RoomSnapshot } | { ok: false; code: ClientErrorCode }> {
    const connected = await whenConnected();
    if (!connected.ok) return connected;
    const answer = await request(event, payload);
    if (!answer.ok) return answer;
    const parsed = parseAck(answer.reply, true);
    if (parsed.kind === 'seat') return { ok: true, token: parsed.token, snapshot: parsed.snapshot };
    return fail(parsed.kind === 'error' ? parsed.code : 'bad_response');
  }

  /**
   * Create or join: takes a new seat and remembers its token.
   * @param event - `room:create` or `room:join`.
   * @param payload - Event payload.
   * @returns The new snapshot, or a failure.
   */
  async function takeSeat(event: 'room:create' | 'room:join', payload: unknown): Promise<Result<RoomSnapshot>> {
    seatCalls += 1;
    try {
      const result = await seatRequest(event, payload);
      if (!result.ok) return result;
      saveRoomSession({ token: result.token, code: result.snapshot.code });
      setState({ snapshot: result.snapshot, resuming: false, closed: false });
      return { ok: true, value: result.snapshot };
    } finally {
      seatCalls -= 1;
    }
  }

  /**
   * Create or join with the character choice. A server from before the blob update rejects the unknown
   * `blob` field with `invalid_request`; then the request is repeated without it and the client
   * remembers to leave it out, so online play keeps working against the older server.
   * @param event - `room:create` or `room:join`.
   * @param base - The payload without the blob.
   * @param blob - The character to ask for.
   * @returns The new snapshot, or a failure.
   */
  async function takeSeatWithBlob(
    event: 'room:create' | 'room:join',
    base: Record<string, unknown>,
    blob: BlobId,
  ): Promise<Result<RoomSnapshot>> {
    if (state.legacyServer) return takeSeat(event, base);
    const first = await takeSeat(event, { ...base, blob });
    if (first.ok || first.code !== 'invalid_request') return first;
    const retry = await takeSeat(event, base);
    if (retry.ok) setState({ legacyServer: true });
    return retry;
  }

  /**
   * Resumes the stored seat. Shared by the public call and the automatic resume on connect.
   * @returns The snapshot, or a failure.
   */
  function resume(): Promise<Result<RoomSnapshot>> {
    if (resumeInFlight) return resumeInFlight;
    const session = loadRoomSession();
    if (!session) {
      setState({ resuming: false });
      return Promise.resolve(fail('unknown_token'));
    }
    setState({ resuming: true });
    /**
     * Asks the server for the seat and applies the outcome.
     * @returns The snapshot, or a failure.
     */
    const run = async (): Promise<Result<RoomSnapshot>> => {
      const result = await seatRequest('room:resume', { token: session.token });
      if (result.ok) {
        saveRoomSession({ token: result.token, code: result.snapshot.code });
        setState({ snapshot: result.snapshot, resuming: false, closed: false });
        return { ok: true, value: result.snapshot };
      }
      // A code from the server means the seat is gone for good; a network failure keeps it for a retry.
      const seatGone = result.code !== 'connection_failed' && result.code !== 'timeout' && result.code !== 'bad_response';
      if (seatGone) {
        clearRoomSession();
        setState({ snapshot: null, resuming: false });
      } else {
        setState({ resuming: false });
      }
      return result;
    };
    resumeInFlight = run().finally(() => {
      resumeInFlight = null;
    });
    return resumeInFlight;
  }

  /**
   * Runs an event with a plain ok/error ack.
   * @param event - Event name.
   * @param payload - Event payload.
   * @returns Success, or a failure code.
   */
  async function simple(event: string, payload: unknown): Promise<Result> {
    const connected = await whenConnected();
    if (!connected.ok) return connected;
    const answer = await request(event, payload);
    if (!answer.ok) return answer;
    const parsed = parseAck(answer.reply, false);
    if (parsed.kind === 'ok') return OK;
    return fail(parsed.kind === 'error' ? parsed.code : 'bad_response');
  }

  return {
    getState: () => state,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    onEmote: (listener) => {
      emoteListeners.add(listener);
      return () => {
        emoteListeners.delete(listener);
      };
    },
    connect,
    createRoom: (name, blob) => takeSeatWithBlob('room:create', { name }, blob ?? loadCpuSetup().blob),
    joinRoom: (code, name, blob) => takeSeatWithBlob('room:join', { code, name }, blob ?? loadCpuSetup().blob),
    resume,
    leave: async () => {
      // Forget the seat first: the UI must not stay in a room we asked to leave, even if the network is down.
      clearRoomSession();
      setState({ snapshot: null, resuming: false, closed: false });
      if (socket?.connected) await request('room:leave', {});
    },
    updateSettings: (settings: RoomSettings) => simple('room:settings', settings),
    updateBlob: (blob: BlobId) => simple('room:blob', { blob }),
    start: () => simple('room:start', {}),
    backToLobby: () => simple('room:back-to-lobby', {}),
    sendAction: (action: Action) => simple('game:action', { action }),
    sendEmote: (emote: EmoteId) => simple('emote:send', { emote }),
    disconnect: () => {
      userClosed = true;
      settleWaiters(fail('connection_failed'));
      socket?.disconnect();
      setState({ connection: 'disconnected' });
    },
  };
}
