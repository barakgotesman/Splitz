import { mkdtemp, mkdir, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createRng } from '@splitz/shared';
import type { Ack, ClientToServerEvents, RoomSnapshot, SeatAck, ServerToClientEvents } from '@splitz/shared';
import { io as connect } from 'socket.io-client';
import type { Socket } from 'socket.io-client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { loadEnv } from './config/env';
import { resolveWebPath } from './http/staticFiles';
import { startServer } from './server';
import type { App } from './server';

type Client = Socket<ServerToClientEvents, ClientToServerEvents>;

let app: App;
let webDist: string;
const clients: Client[] = [];

beforeEach(async () => {
  webDist = await mkdtemp(join(tmpdir(), 'splitz-web-'));
  await mkdir(join(webDist, 'assets'));
  await writeFile(join(webDist, 'index.html'), '<!doctype html><title>Splitz</title>');
  await writeFile(join(webDist, 'assets', 'app.js'), 'console.log(1)');
  let counter = 0;
  app = await startServer(
    { port: 0, webDist, webOrigins: ['https://splitz.vercel.app'] },
    { now: Date.now, rng: createRng(5), newToken: () => `token-${++counter}` },
  );
});

afterEach(async () => {
  clients.splice(0).forEach((c) => c.close());
  await app.close();
});

/**
 * Opens a client connected to the test server.
 * @returns A connected socket.
 */
async function open(): Promise<Client> {
  const client: Client = connect(`http://127.0.0.1:${app.port}`, { transports: ['websocket'] });
  clients.push(client);
  await new Promise<void>((resolve) => client.on('connect', resolve));
  return client;
}

/**
 * Sends an event and waits for its ack.
 * @param client - The socket.
 * @param event - Event name.
 * @param payload - Event payload.
 * @returns The ack.
 */
function call(client: Client, event: keyof ClientToServerEvents, payload: unknown): Promise<Ack<SeatAck>> {
  return new Promise((resolve) => {
    (client as unknown as { emit: (e: string, p: unknown, a: (r: Ack<SeatAck>) => void) => void }).emit(event, payload, resolve);
  });
}

/**
 * Waits for the next snapshot that satisfies a condition.
 * @param client - The socket.
 * @param accept - Condition on the snapshot.
 * @returns The matching snapshot.
 */
function nextSnapshot(client: Client, accept: (s: RoomSnapshot) => boolean): Promise<RoomSnapshot> {
  return new Promise((resolve) => {
    /**
     * Resolves once a snapshot satisfies the condition.
     * @param snapshot - Snapshot just received.
     */
    const listener = (snapshot: RoomSnapshot): void => {
      if (accept(snapshot)) {
        client.off('room:snapshot', listener);
        resolve(snapshot);
      }
    };
    client.on('room:snapshot', listener);
  });
}

describe('http', () => {
  it('answers /health', async () => {
    const response = await fetch(`http://127.0.0.1:${app.port}/health`);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ status: 'ok' });
  });

  it('serves the web app and falls back to index.html for client routes', async () => {
    const home = await fetch(`http://127.0.0.1:${app.port}/`);
    expect(await home.text()).toContain('<title>Splitz</title>');
    const room = await fetch(`http://127.0.0.1:${app.port}/room/ABCDE`);
    expect(room.status).toBe(200);
    expect(await room.text()).toContain('<title>Splitz</title>');
    const asset = await fetch(`http://127.0.0.1:${app.port}/assets/app.js`);
    expect(asset.headers.get('content-type')).toContain('javascript');
    expect(asset.headers.get('cache-control')).toContain('immutable');
  });

  it('refuses paths that escape the web folder', () => {
    // Whatever the attempt, a resolved path must stay inside the folder (or be refused).
    for (const attempt of ['/../secret.txt', '/%2e%2e/secret.txt', '/..%2f..%2fsecret.txt', '/a/../../secret.txt', '/\..\secret.txt']) {
      const resolved = resolveWebPath(webDist, attempt);
      expect(resolved === null || resolved.startsWith(webDist)).toBe(true);
    }
    expect(resolveWebPath(webDist, '/bad%00name')).toBeNull();
    expect(resolveWebPath(webDist, '/%E0%A4%A')).toBeNull();
    expect(resolveWebPath(webDist, '/assets/app.js')).toBe(join(webDist, 'assets', 'app.js'));
  });
});

describe('cors', () => {
  it('lets only the configured web origin open the socket from a browser', async () => {
    const url = `http://127.0.0.1:${app.port}/socket.io/?EIO=4&transport=polling`;
    const allowed = await fetch(url, { headers: { Origin: 'https://splitz.vercel.app' } });
    expect(allowed.headers.get('access-control-allow-origin')).toBe('https://splitz.vercel.app');
    const other = await fetch(url, { headers: { Origin: 'https://evil.example' } });
    expect(other.headers.get('access-control-allow-origin')).toBeNull();
  });
});

describe('env', () => {
  it('reads PORT and fails fast on bad values', () => {
    expect(loadEnv({ PORT: '8080' }).port).toBe(8080);
    expect(loadEnv({}).port).toBe(3000);
    expect(() => loadEnv({ PORT: 'abc' })).toThrow();
    expect(() => loadEnv({ PORT: '70000' })).toThrow();
    expect(() => loadEnv({ PORT: '-1' })).toThrow();
    expect(loadEnv({}).webOrigins).toEqual([]);
    expect(loadEnv({ WEB_ORIGIN: 'https://a.vercel.app/, http://localhost:5173' }).webOrigins).toEqual([
      'https://a.vercel.app',
      'http://localhost:5173',
    ]);
    expect(() => loadEnv({ WEB_ORIGIN: 'not a url' })).toThrow();
    expect(() => loadEnv({ WEB_ORIGIN: 'ftp://example.com' })).toThrow();
  });
});

describe('realtime', () => {
  it('runs a lobby and a match between two clients, each seeing only its own view', async () => {
    const host = await open();
    const guest = await open();

    const created = await call(host, 'room:create', { name: 'Dana' });
    if (!created.ok) throw new Error('create failed');
    const joinedSnapshot = nextSnapshot(host, (s) => s.players.length === 2);
    const joined = await call(guest, 'room:join', { code: created.snapshot.code.toLowerCase(), name: 'Ori' });
    expect(joined.ok).toBe(true);
    expect((await joinedSnapshot).players.map((p) => p.name)).toEqual(['Dana', 'Ori']);

    expect(await call(guest, 'room:start', {})).toEqual({ ok: false, code: 'not_host' });
    expect((await call(host, 'room:settings', { board: 'open-floor', modifier: 'fog' })).ok).toBe(true);

    const hostPlaying = nextSnapshot(host, (s) => s.phase === 'playing');
    const guestPlaying = nextSnapshot(guest, (s) => s.phase === 'playing');
    expect((await call(host, 'room:start', {})).ok).toBe(true);
    const [hostSnap, guestSnap] = await Promise.all([hostPlaying, guestPlaying]);
    expect(hostSnap.view?.modifier).toBe('fog');
    expect(hostSnap.view?.viewer).toBe('p1');
    expect(guestSnap.view?.viewer).toBe('p2');

    // Fog: the host's own view never shows the far corner that holds the guest's piece.
    if (hostSnap.view?.modifier !== 'fog') throw new Error('wrong view');
    expect(hostSnap.view.view.board[6]).toBe('hidden');

    const move = { from: { row: 0, col: 0 }, to: { row: 1, col: 1 } };
    expect(await call(guest, 'game:action', { action: { type: 'move', move } })).toEqual({ ok: false, code: 'invalid_action' });
    const guestUpdated = nextSnapshot(guest, (s) => s.view?.modifier === 'fog' && s.view.view.turn === 1);
    expect((await call(host, 'game:action', { action: { type: 'move', move } })).ok).toBe(true);
    await guestUpdated;
  });

  it('rejects malformed payloads and missing acks without crashing', async () => {
    const client = await open();
    expect(await call(client, 'room:create', { name: 42 })).toEqual({ ok: false, code: 'invalid_request' });
    expect(await call(client, 'room:join', { code: 'ABCDE', name: 'Ori', extra: 1 })).toEqual({
      ok: false,
      code: 'invalid_request',
    });
    expect(await call(client, 'game:action', { action: { type: 'move' } })).toEqual({ ok: false, code: 'invalid_request' });
    expect(await call(client, 'room:start', {})).toEqual({ ok: false, code: 'unknown_token' });
    client.emit('room:leave', {} as never, undefined as never); // no ack: must not throw
    expect(await call(client, 'room:create', { name: 'Dana' })).toMatchObject({ ok: true });
  });

  it('assigns different blobs, rejects a clash and bad blob payloads, and reports the leaver', async () => {
    const host = await open();
    const guest = await open();
    const created = await call(host, 'room:create', { name: 'Dana', blob: 'zap' });
    if (!created.ok) throw new Error('create failed');
    expect(created.snapshot.players[0]?.blob).toBe('zap');
    const joined = await call(guest, 'room:join', { code: created.snapshot.code, name: 'Ori', blob: 'zap' });
    if (!joined.ok) throw new Error('join failed');
    expect(joined.snapshot.players.map((p) => p.blob)).toEqual(['zap', 'goop']);

    expect(await call(guest, 'room:blob', { blob: 'zap' })).toEqual({ ok: false, code: 'blob_taken' });
    expect(await call(guest, 'room:blob', { blob: 'lava' })).toEqual({ ok: false, code: 'invalid_request' });
    expect(await call(guest, 'room:blob', { blob: 'plum', extra: 1 })).toEqual({ ok: false, code: 'invalid_request' });
    expect(await call(host, 'room:create', { name: 'Dana', blob: 'lava' })).toEqual({ ok: false, code: 'invalid_request' });
    const changed = nextSnapshot(host, (s) => s.players[1]?.blob === 'plum');
    expect((await call(guest, 'room:blob', { blob: 'plum' })).ok).toBe(true);
    await changed;

    expect((await call(host, 'room:settings', { board: 'random', modifier: 'fog' })).ok).toBe(true);
    const playing = nextSnapshot(host, (s) => s.phase === 'playing');
    expect((await call(host, 'room:start', {})).ok).toBe(true);
    const snap = await playing;
    expect(snap.resolved?.modifier).toBe('fog');
    expect(snap.resolved?.board).not.toBe('random');
    expect(await call(host, 'room:blob', { blob: 'poppy' })).toEqual({ ok: false, code: 'wrong_phase' });

    const finished = nextSnapshot(host, (s) => s.phase === 'finished');
    expect((await call(guest, 'room:leave', {})).ok).toBe(true);
    expect((await finished).result).toEqual({ winner: 'p1', reason: 'forfeit', leaver: { player: 'p2', name: 'Ori' } });
  });

  it('lets a client resume its seat with the token after reconnecting', async () => {
    const host = await open();
    const created = await call(host, 'room:create', { name: 'Dana' });
    if (!created.ok) throw new Error('create failed');
    host.close();
    const again = await open();
    const resumed = await call(again, 'room:resume', { token: created.token });
    expect(resumed).toMatchObject({ ok: true, token: created.token });
    expect(await call(await open(), 'room:resume', { token: 'nope' })).toEqual({ ok: false, code: 'unknown_token' });
  });

  it('tells a third visitor the room is full and relays emotes with a cooldown', async () => {
    const [a, b, c] = [await open(), await open(), await open()];
    const created = await call(a, 'room:create', { name: 'Dana' });
    if (!created.ok) throw new Error('create failed');
    await call(b, 'room:join', { code: created.snapshot.code, name: 'Ori' });
    expect(await call(c, 'room:join', { code: created.snapshot.code, name: 'Third' })).toEqual({ ok: false, code: 'room_full' });

    const got = new Promise<{ from: string; emote: string }>((resolve) => b.once('emote:received', resolve));
    expect((await call(a, 'emote:send', { emote: 'gg' })).ok).toBe(true);
    expect(await got).toEqual({ from: 'p1', emote: 'gg' });
    expect(await call(a, 'emote:send', { emote: 'gg' })).toEqual({ ok: false, code: 'emote_too_fast' });
    expect(await call(a, 'emote:send', { emote: 'free text' })).toEqual({ ok: false, code: 'invalid_request' });
  });
});
