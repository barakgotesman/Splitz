// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { DEFAULT_CPU_SETUP, loadRoomSession, saveCpuSetup, saveRoomSession } from '../storage';
import { FakeSocket, makeSnapshot } from './fakeSocket';
import { createRoomClient } from './roomClient';

const SEAT = { ok: true, token: 'tok-1', snapshot: makeSnapshot() };

/**
 * Builds a client over a fake socket.
 * @param ackTimeoutMs - Ack timeout to use.
 * @returns The client and its socket.
 */
function setup(ackTimeoutMs = 50) {
  const socket = new FakeSocket();
  const client = createRoomClient({ createSocket: () => socket, ackTimeoutMs });
  return { socket, client };
}

/**
 * Waits for queued microtasks and timers to run.
 * @returns A promise that settles after a tick.
 */
function tick(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 5));
}

describe('room client', () => {
  beforeEach(() => sessionStorage.clear());
  afterEach(() => sessionStorage.clear());

  it('creates a room, stores the token and exposes the snapshot', async () => {
    const { client, socket } = setup();
    socket.replier = () => SEAT;
    const result = await client.createRoom('SAM');
    expect(result).toEqual({ ok: true, value: SEAT.snapshot });
    expect(socket.sent[0]).toEqual({ event: 'room:create', payload: { name: 'SAM', blob: 'goop' } });
    expect(loadRoomSession()).toEqual({ token: 'tok-1', code: 'ABCDE' });
    expect(client.getState()).toMatchObject({ connection: 'connected', snapshot: SEAT.snapshot, closed: false });
  });

  it('sends the last saved blob, or the one passed in, and can change it later', async () => {
    const { client, socket } = setup();
    saveCpuSetup({ ...DEFAULT_CPU_SETUP, blob: 'plum' });
    socket.replier = () => SEAT;
    await client.createRoom('SAM');
    await client.joinRoom('ABCDE', 'SAM', 'zap');
    expect(socket.sent[0]?.payload).toEqual({ name: 'SAM', blob: 'plum' });
    expect(socket.sent[1]?.payload).toEqual({ code: 'ABCDE', name: 'SAM', blob: 'zap' });
    expect(await client.updateBlob('poppy')).toEqual({ ok: true, value: undefined });
    expect(socket.sent[2]).toEqual({ event: 'room:blob', payload: { blob: 'poppy' } });
    socket.replier = () => ({ ok: false, code: 'blob_taken' });
    expect(await client.updateBlob('goop')).toEqual({ ok: false, code: 'blob_taken' });
    localStorage.clear();
  });

  it('rejects a snapshot without blobs as a bad response', async () => {
    const { client, socket } = setup();
    const bad = makeSnapshot({ players: [{ player: 'p1', name: 'SAM', connected: true, isHost: true }] as never });
    socket.replier = () => ({ ok: true, token: 'tok-1', snapshot: bad });
    expect(await client.createRoom('SAM')).toEqual({ ok: false, code: 'bad_response' });
  });

  it('joins a room with a code and name', async () => {
    const { client, socket } = setup();
    socket.replier = () => ({ ...SEAT, token: 'tok-2' });
    const result = await client.joinRoom('ABCDE', 'LEE');
    expect(result.ok).toBe(true);
    expect(socket.sent[0]).toEqual({ event: 'room:join', payload: { code: 'ABCDE', name: 'LEE', blob: 'goop' } });
    expect(loadRoomSession()?.token).toBe('tok-2');
  });

  it('returns server errors as codes and stores nothing', async () => {
    const { client, socket } = setup();
    socket.replier = () => ({ ok: false, code: 'room_full' });
    expect(await client.joinRoom('ABCDE', 'LEE')).toEqual({ ok: false, code: 'room_full' });
    expect(loadRoomSession()).toBeNull();
    expect(client.getState().snapshot).toBeNull();
  });

  it('reports malformed and unknown replies as bad_response', async () => {
    const { client, socket } = setup();
    socket.replier = () => ({ ok: true, token: 'x', snapshot: { nope: 1 } });
    expect(await client.createRoom('SAM')).toEqual({ ok: false, code: 'bad_response' });
    socket.replier = () => ({ ok: false, code: 'made_up_code' });
    expect(await client.createRoom('SAM')).toEqual({ ok: false, code: 'bad_response' });
  });

  it('fails with connection_failed when the server cannot be reached', async () => {
    const { client, socket } = setup();
    socket.failConnect = true;
    expect(await client.createRoom('SAM')).toEqual({ ok: false, code: 'connection_failed' });
  });

  it('fails with timeout when the server never answers', async () => {
    const { client, socket } = setup(20);
    socket.replier = () => undefined;
    expect(await client.createRoom('SAM')).toEqual({ ok: false, code: 'timeout' });
  });

  it('updates the snapshot from pushes and ignores malformed ones', async () => {
    const { client, socket } = setup();
    socket.replier = () => SEAT;
    await client.createRoom('SAM');
    const next = makeSnapshot({ players: [...SEAT.snapshot.players, { player: 'p2', name: 'LEE', connected: true, isHost: false, blob: 'poppy' }] });
    socket.push('room:snapshot', next);
    expect(client.getState().snapshot).toEqual(next);
    socket.push('room:snapshot', { garbage: true });
    expect(client.getState().snapshot).toEqual(next);
  });

  it('notifies subscribers and emote listeners, ignoring bad emotes', async () => {
    const { client, socket } = setup();
    socket.replier = () => SEAT;
    let changes = 0;
    client.subscribe(() => (changes += 1));
    const emotes: string[] = [];
    client.onEmote((e) => emotes.push(`${e.from}:${e.emote}`));
    await client.createRoom('SAM');
    expect(changes).toBeGreaterThan(0);
    socket.push('emote:received', { from: 'p2', emote: 'gg' });
    socket.push('emote:received', { from: 'p2', emote: 'insult' });
    expect(emotes).toEqual(['p2:gg']);
  });

  it('resumes the stored seat after a reconnect', async () => {
    const { client, socket } = setup();
    socket.replier = (event) => (event === 'room:resume' ? { ...SEAT, snapshot: makeSnapshot({ phase: 'playing' }) } : SEAT);
    await client.createRoom('SAM');
    socket.serverDisconnect();
    expect(client.getState().connection).toBe('disconnected');
    socket.serverConnect();
    await tick();
    expect(socket.sent.at(-1)).toEqual({ event: 'room:resume', payload: { token: 'tok-1' } });
    expect(client.getState()).toMatchObject({ connection: 'connected', resuming: false });
    expect(client.getState().snapshot?.phase).toBe('playing');
  });

  it('resumes a seat left by a reload when connect() is called', async () => {
    saveRoomSession({ token: 'old', code: 'ABCDE' });
    const { client, socket } = setup();
    expect(client.getState().resuming).toBe(true);
    socket.replier = () => ({ ...SEAT, token: 'old' });
    client.connect();
    await tick();
    expect(socket.sent[0]).toEqual({ event: 'room:resume', payload: { token: 'old' } });
    expect(client.getState()).toMatchObject({ resuming: false });
    expect(client.getState().snapshot).not.toBeNull();
  });

  it('forgets an expired seat when resume is refused', async () => {
    saveRoomSession({ token: 'stale', code: 'ABCDE' });
    const { client, socket } = setup();
    socket.replier = () => ({ ok: false, code: 'unknown_token' });
    client.connect();
    await tick();
    expect(loadRoomSession()).toBeNull();
    expect(client.getState()).toMatchObject({ snapshot: null, resuming: false });
  });

  it('keeps the seat when resume fails only because of the network', async () => {
    saveRoomSession({ token: 'keep', code: 'ABCDE' });
    const { client, socket } = setup(20);
    socket.replier = () => undefined;
    client.connect();
    await tick();
    await new Promise((r) => setTimeout(r, 40));
    expect(loadRoomSession()?.token).toBe('keep');
    expect(client.getState().resuming).toBe(false);
  });

  it('leave clears the token and snapshot and tells the server', async () => {
    const { client, socket } = setup();
    socket.replier = () => SEAT;
    await client.createRoom('SAM');
    socket.replier = () => ({ ok: true });
    await client.leave();
    expect(socket.sent.at(-1)?.event).toBe('room:leave');
    expect(loadRoomSession()).toBeNull();
    expect(client.getState().snapshot).toBeNull();
    // A snapshot that arrives after leaving must not bring the room back.
    socket.push('room:snapshot', makeSnapshot());
    expect(client.getState().snapshot).toBeNull();
  });

  it('room:closed drops the seat and marks the state closed', async () => {
    const { client, socket } = setup();
    socket.replier = () => SEAT;
    await client.createRoom('SAM');
    socket.push('room:closed');
    expect(loadRoomSession()).toBeNull();
    expect(client.getState()).toMatchObject({ snapshot: null, closed: true });
  });

  it('sends settings, start, back-to-lobby, action and emote with ack codes', async () => {
    const { client, socket } = setup();
    socket.replier = () => ({ ok: true });
    expect(await client.updateSettings({ board: 'gates', modifier: 'fog' })).toEqual({ ok: true, value: undefined });
    await client.start();
    await client.backToLobby();
    await client.sendAction({ type: 'pass' });
    await client.sendEmote('gg');
    expect(socket.sent.map((s) => s.event)).toEqual([
      'room:settings',
      'room:start',
      'room:back-to-lobby',
      'game:action',
      'emote:send',
    ]);
    expect(socket.sent[3]?.payload).toEqual({ action: { type: 'pass' } });
    expect(socket.sent[4]?.payload).toEqual({ emote: 'gg' });
    socket.replier = () => ({ ok: false, code: 'not_host' });
    expect(await client.start()).toEqual({ ok: false, code: 'not_host' });
  });

  it('disconnect closes the socket', async () => {
    const { client, socket } = setup();
    socket.replier = () => SEAT;
    await client.createRoom('SAM');
    client.disconnect();
    expect(socket.disconnectCalls).toBe(1);
    expect(client.getState().connection).toBe('disconnected');
  });
});
