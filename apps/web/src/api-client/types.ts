import type { Action, BlobId, EmoteId, RoomErrorCode, RoomSettings, RoomSnapshot } from '@splitz/shared';

/** Where the socket is right now. `disconnected` is also the state before the first connect. */
export type ConnectionState = 'connecting' | 'connected' | 'disconnected';

/** Failures that never reach the server, next to the codes the server sends. Codes only, never display text. */
export type ClientErrorCode = RoomErrorCode | 'connection_failed' | 'timeout' | 'bad_response';

/** Outcome of a client call: success with a value, or an error code for the UI to translate. */
export type Result<T = undefined> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly code: ClientErrorCode };

/** Everything a screen needs to render the online session. Replaced (never mutated) on each change. */
export interface RoomClientState {
  readonly connection: ConnectionState;
  /** The latest snapshot for this seat; null when not seated. */
  readonly snapshot: RoomSnapshot | null;
  /** True while a stored seat is being resumed after a reload or reconnect. */
  readonly resuming: boolean;
  /** True after the server told us the room no longer exists. Cleared by the next create or join. */
  readonly closed: boolean;
  /** True when the server predates character choice: no blob field, so the lobby hides the picker. */
  readonly legacyServer: boolean;
}

/** An emote that someone in the room sent. */
export interface EmoteEvent {
  readonly from: 'p1' | 'p2';
  readonly emote: EmoteId;
}

/**
 * The few socket features the client uses. The real Socket.IO socket is adapted to this in
 * `socketFactory.ts`, and tests pass a fake. Payloads are `unknown` on purpose: the client validates
 * everything that comes in.
 */
export interface RealtimeSocket {
  readonly connected: boolean;
  /** Starts connecting (sockets are created with auto-connect off). */
  connect(): void;
  /** Closes the connection and stops reconnecting. */
  disconnect(): void;
  /** Listens for a built-in (`connect`, `disconnect`, `connect_error`) or server event. */
  on(event: string, listener: (...args: unknown[]) => void): void;
  /** Sends an event and passes the server's ack reply to `ack`. */
  emit(event: string, payload: unknown, ack: (reply: unknown) => void): void;
}

/** Creates a socket for a URL (empty string means the page's own origin). Injectable for tests. */
export type SocketFactory = (url: string) => RealtimeSocket;

/** The realtime client. Framework-free: the React layer wraps it. */
export interface RoomClient {
  /** The current state. The same object is returned until something changes. */
  getState(): RoomClientState;
  /** Calls `listener` after every state change. Returns an unsubscribe function. */
  subscribe(listener: () => void): () => void;
  /** Calls `listener` for each emote received. Returns an unsubscribe function. */
  onEmote(listener: (event: EmoteEvent) => void): () => void;
  /** Opens the socket if it is not open; a stored seat is resumed automatically on connect. */
  connect(): void;
  /** Creates a room and takes its host seat. The blob defaults to the last saved choice. */
  createRoom(name: string, blob?: BlobId): Promise<Result<RoomSnapshot>>;
  /** Joins a room by code. The blob defaults to the last saved choice; the server may give another if it is taken. */
  joinRoom(code: string, name: string, blob?: BlobId): Promise<Result<RoomSnapshot>>;
  /** Asks for the stored seat back. Fails with `unknown_token` (and forgets it) when it expired. */
  resume(): Promise<Result<RoomSnapshot>>;
  /** Leaves the room, forgets the seat token and clears the snapshot. Always succeeds locally. */
  leave(): Promise<void>;
  /** Host only: changes the lobby settings. */
  updateSettings(settings: RoomSettings): Promise<Result>;
  /** Lobby only: changes my character. Fails with `blob_taken` when the other player has it. */
  updateBlob(blob: BlobId): Promise<Result>;
  /** Host only: starts the match (needs two players). */
  start(): Promise<Result>;
  /** Returns a finished room to the lobby. */
  backToLobby(): Promise<Result>;
  /** Sends a move, card or pass in a running match. */
  sendAction(action: Action): Promise<Result>;
  /** Sends one of the fixed emotes. */
  sendEmote(emote: EmoteId): Promise<Result>;
  /** Closes the socket and stops reconnecting. The seat token stays, so `connect()` can resume later. */
  disconnect(): void;
}
