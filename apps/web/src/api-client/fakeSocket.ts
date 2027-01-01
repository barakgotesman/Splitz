import type { RoomSnapshot } from '@splitz/shared';
import type { RealtimeSocket } from './types';

/** A scripted server for tests: answers an event with a reply. Return `undefined` to never answer. */
export type FakeReplier = (event: string, payload: unknown) => unknown;

/**
 * A socket double for tests. It records what the client sends, answers through a replier, and lets
 * a test play the server side (connect, disconnect, push events).
 */
export class FakeSocket implements RealtimeSocket {
  connected = false;
  readonly sent: { event: string; payload: unknown }[] = [];
  connectCalls = 0;
  disconnectCalls = 0;
  /** When true, `connect()` succeeds on the next microtask; otherwise the test calls `serverConnect()`. */
  autoConnect = true;
  /** Set to make `connect()` fail instead, as an unreachable server would. */
  failConnect = false;
  replier: FakeReplier = () => ({ ok: true });
  private readonly handlers = new Map<string, ((...args: unknown[]) => void)[]>();

  /**
   * Registers a listener.
   * @param event - Event name.
   * @param listener - Callback.
   * @returns Nothing.
   */
  on(event: string, listener: (...args: unknown[]) => void): void {
    this.handlers.set(event, [...(this.handlers.get(event) ?? []), listener]);
  }

  /**
   * Starts connecting, as the real socket would.
   * @returns Nothing.
   */
  connect(): void {
    this.connectCalls += 1;
    if (this.failConnect) queueMicrotask(() => this.fire('connect_error', new Error('refused')));
    else if (this.autoConnect) queueMicrotask(() => this.serverConnect());
  }

  /**
   * Closes the socket.
   * @returns Nothing.
   */
  disconnect(): void {
    this.disconnectCalls += 1;
    if (this.connected) this.serverDisconnect('io client disconnect');
  }

  /**
   * Records the event and answers it with the replier, if it gives a reply.
   * @param event - Event name.
   * @param payload - Event payload.
   * @param ack - The client's ack callback.
   * @returns Nothing.
   */
  emit(event: string, payload: unknown, ack: (reply: unknown) => void): void {
    this.sent.push({ event, payload });
    const reply = this.replier(event, payload);
    if (reply !== undefined) queueMicrotask(() => ack(reply));
  }

  /**
   * Server side: the connection comes up.
   * @returns Nothing.
   */
  serverConnect(): void {
    this.connected = true;
    this.fire('connect');
  }

  /**
   * Server side: the connection drops.
   * @param reason - Socket.IO disconnect reason.
   * @returns Nothing.
   */
  serverDisconnect(reason = 'transport close'): void {
    this.connected = false;
    this.fire('disconnect', reason);
  }

  /**
   * Server side: pushes an event to the client.
   * @param event - Event name.
   * @param args - Event arguments.
   * @returns Nothing.
   */
  push(event: string, ...args: unknown[]): void {
    this.fire(event, ...args);
  }

  /**
   * Calls the listeners of an event.
   * @param event - Event name.
   * @param args - Arguments.
   * @returns Nothing.
   */
  private fire(event: string, ...args: unknown[]): void {
    (this.handlers.get(event) ?? []).forEach((listener) => listener(...args));
  }
}

/**
 * Builds a valid lobby snapshot for tests.
 * @param patch - Fields to override.
 * @returns A snapshot for the host of room `ABCDE`.
 */
export function makeSnapshot(patch: Partial<RoomSnapshot> = {}): RoomSnapshot {
  return {
    code: 'ABCDE',
    phase: 'lobby',
    settings: { board: 'random', modifier: 'random' },
    players: [{ player: 'p1', name: 'SAM', connected: true, isHost: true, blob: 'goop' }],
    you: { player: 'p1', isHost: true },
    view: null,
    result: null,
    resolved: null,
    ...patch,
  };
}
