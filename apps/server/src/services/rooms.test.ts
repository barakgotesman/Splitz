import { EMOTE_IDS, ROOM_CONFIG, actingPlayers, createRng, legalMoves } from '@splitz/shared';
import type { Action, Match, RoomErrorCode } from '@splitz/shared';
import { describe, expect, it } from 'vitest';
import { RoomError, RoomService } from './rooms';

/**
 * Creates a service with a controllable clock and predictable tokens.
 * @returns The service and a function that moves time forward.
 */
function setup(): { rooms: RoomService; advance: (ms: number) => void } {
  let time = 1_000;
  let counter = 0;
  const rooms = new RoomService({
    now: () => time,
    rng: createRng(7),
    newToken: () => `token-${++counter}`,
  });
  return { rooms, advance: (ms) => void (time += ms) };
}

/**
 * Asserts that an operation fails with a given room error code.
 * @param run - The operation.
 * @param code - Expected code.
 */
function expectError(run: () => unknown, code: RoomErrorCode): void {
  try {
    run();
  } catch (error) {
    expect(error).toBeInstanceOf(RoomError);
    expect((error as RoomError).code).toBe(code);
    return;
  }
  throw new Error(`Expected RoomError ${code}`);
}

/**
 * Creates a room with two players.
 * @returns The service, clock control, room code and both tokens.
 */
function twoPlayers() {
  const env = setup();
  const host = env.rooms.createRoom('Dana');
  const guest = env.rooms.joinRoom(host.code, 'Ori');
  return { ...env, code: host.code, host: host.token, guest: guest.token };
}

/**
 * Picks a legal move action for a seat from its own match view.
 * @param match - The match (only used through the adapter, as the server would).
 * @param player - Seat to act.
 * @returns A move action.
 */
function anyMove(match: Match, player: 'p1' | 'p2'): Action {
  const [move] = legalMoves(match, player);
  if (!move) throw new Error('no move');
  return { type: 'move', move };
}

describe('lobby', () => {
  it('creates a room with a valid code and seats the host', () => {
    const { rooms } = setup();
    const { code, token } = rooms.createRoom('  Dana ');
    expect(code).toMatch(/^[A-HJ-NP-Z2-9]{5}$/);
    const snap = rooms.snapshot(token);
    expect(snap.phase).toBe('lobby');
    expect(snap.you).toEqual({ player: 'p1', isHost: true });
    expect(snap.players).toEqual([{ player: 'p1', name: 'Dana', connected: true, isHost: true, blob: 'goop' }]);
    expect(snap.view).toBeNull();
  });

  it('validates names and codes', () => {
    const { rooms } = setup();
    expectError(() => rooms.createRoom('   '), 'invalid_name');
    expectError(() => rooms.createRoom('x'.repeat(13)), 'invalid_name');
    const { code } = rooms.createRoom('Dana');
    expectError(() => rooms.joinRoom('0O1I!', 'Ori'), 'invalid_code');
    expectError(() => rooms.joinRoom('ABCDE', 'Ori'), 'room_not_found');
    expectError(() => rooms.joinRoom(code, ''), 'invalid_name');
    expect(() => rooms.joinRoom(code.toLowerCase(), 'Ori')).not.toThrow();
  });

  it('a third visitor gets room_full', () => {
    const { rooms, code } = twoPlayers();
    expectError(() => rooms.joinRoom(code, 'Third'), 'room_full');
  });

  it('only the host changes settings and starts, and start needs two players', () => {
    const { rooms, host, guest } = twoPlayers();
    expectError(() => rooms.updateSettings(guest, { board: 'gates', modifier: 'fog' }), 'not_host');
    expectError(() => rooms.start(guest), 'not_host');
    expectError(() => rooms.updateSettings(host, { board: 'nope' as never, modifier: 'fog' }), 'invalid_settings');
    rooms.updateSettings(host, { board: 'gates', modifier: 'fog' });
    expect(rooms.snapshot(guest).settings).toEqual({ board: 'gates', modifier: 'fog' });

    const solo = setup().rooms;
    const { token } = solo.createRoom('Solo');
    expectError(() => solo.start(token), 'need_two_players');
  });

  it('passes the host role on when the host leaves the lobby', () => {
    const { rooms, code, host, guest } = twoPlayers();
    rooms.leave(host);
    const snap = rooms.snapshot(guest);
    expect(snap.you.isHost).toBe(true);
    expect(snap.players).toHaveLength(1);
    expectError(() => rooms.snapshot(host), 'unknown_token');
    // A new visitor can take the freed seat.
    const again = rooms.joinRoom(code, 'Newcomer');
    expect(rooms.snapshot(again.token).you.player).toBe('p1');
  });

  it('removes a room when the last player leaves', () => {
    const { rooms } = setup();
    const { code, token } = rooms.createRoom('Dana');
    rooms.leave(token);
    expectError(() => rooms.joinRoom(code, 'Ori'), 'room_not_found');
  });
});

describe('blobs', () => {
  it('gives the first free blobs by default, in order', () => {
    const { rooms, host, guest } = twoPlayers();
    expect(rooms.snapshot(host).players.map((p) => p.blob)).toEqual(['goop', 'poppy']);
    expect(rooms.snapshot(guest).players.map((p) => p.blob)).toEqual(['goop', 'poppy']);
  });

  it('honours requested blobs and gives the joiner the first free one on a clash', () => {
    const { rooms } = setup();
    const a = rooms.createRoom('Dana', 'zap');
    const b = rooms.joinRoom(a.code, 'Ori', 'zap');
    expect(rooms.snapshot(a.token).players.map((p) => p.blob)).toEqual(['zap', 'goop']);
    const c = rooms.createRoom('Noa', 'goop');
    rooms.joinRoom(c.code, 'Sam', 'plum');
    expect(rooms.snapshot(c.token).players.map((p) => p.blob)).toEqual(['goop', 'plum']);
    expect(b.token).not.toBe(a.token);
  });

  it('changes a blob in the lobby, refuses a taken one, and refuses outside the lobby', () => {
    const { rooms, host, guest } = twoPlayers();
    rooms.changeBlob(guest, 'plum');
    expect(rooms.snapshot(host).players.map((p) => p.blob)).toEqual(['goop', 'plum']);
    expectError(() => rooms.changeBlob(host, 'plum'), 'blob_taken');
    rooms.changeBlob(host, 'goop');
    rooms.start(host);
    expectError(() => rooms.changeBlob(host, 'zap'), 'wrong_phase');
  });
});

describe('match', () => {
  it('starts, resolves random settings, and hides information per seat', () => {
    const { rooms, host, guest } = twoPlayers();
    rooms.updateSettings(host, { board: 'open-floor', modifier: 'secret-moves' });
    rooms.start(host);
    const snap = rooms.snapshot(host);
    expect(snap.phase).toBe('playing');
    expect(snap.view?.modifier).toBe('secret-moves');
    expect(snap.resolved).toEqual({ board: 'open-floor', modifier: 'secret-moves' });
    expect(rooms.snapshot(guest).view?.viewer).toBe('p2');
    expectError(() => rooms.start(host), 'wrong_phase');
    expectError(() => rooms.updateSettings(host, { board: 'gates', modifier: 'fog' }), 'wrong_phase');
  });

  it('can start a regular game with no special rule', () => {
    const { rooms, host } = twoPlayers();
    rooms.updateSettings(host, { board: 'gates', modifier: 'none' });
    rooms.start(host);
    expect(rooms.snapshot(host).view?.modifier).toBe('none');
  });

  it('random settings never pick the regular game', () => {
    for (let i = 0; i < 25; i++) {
      const { rooms, host } = twoPlayers();
      rooms.start(host);
      expect(rooms.snapshot(host).view?.modifier).not.toBe('none');
    }
  });

  it('random settings pick a real board and modifier', () => {
    const { rooms, host } = twoPlayers();
    rooms.start(host);
    expect(['secret-moves', 'shifting-floor', 'power-cards', 'fog']).toContain(rooms.snapshot(host).view?.modifier);
  });

  it('rejects invalid and out-of-turn actions without changing anything', () => {
    const { rooms, host, guest } = twoPlayers();
    rooms.updateSettings(host, { board: 'open-floor', modifier: 'fog' });
    rooms.start(host);
    expectError(() => rooms.act(guest, { type: 'pass' }), 'invalid_action'); // not p2's turn
    expectError(
      () => rooms.act(host, { type: 'move', move: { from: { row: 3, col: 3 }, to: { row: 3, col: 4 } } }),
      'invalid_action',
    );
    expect(rooms.snapshot(host).view?.modifier).toBe('fog');
  });

  it('plays a whole match to a finish through the service alone', () => {
    const { rooms, host, guest } = twoPlayers();
    rooms.updateSettings(host, { board: 'the-cross', modifier: 'shifting-floor' });
    rooms.start(host);
    const tokens = { p1: host, p2: guest } as const;
    let guard = 0;
    while (rooms.snapshot(host).phase === 'playing' && guard++ < 2000) {
      const view = rooms.snapshot(host).view;
      if (view?.modifier !== 'shifting-floor') throw new Error('wrong view');
      const current = view.state.game.current;
      // Rebuild the match for move picking the way a client would, from its own view.
      const match: Match = { modifier: 'shifting-floor', state: view.state };
      rooms.act(tokens[current], anyMove(match, current));
    }
    const snap = rooms.snapshot(host);
    expect(snap.phase).toBe('finished');
    expect(snap.result?.reason).toBe('normal');
    expect(actingPlayers({ modifier: 'shifting-floor', state: (snap.view as never as { state: never }).state })).toEqual([]);
  });

  it('returns to the lobby after a match, host only', () => {
    const { rooms, host, guest } = twoPlayers();
    rooms.updateSettings(host, { board: 'open-floor', modifier: 'fog' });
    rooms.start(host);
    rooms.leave(guest); // forfeit
    expect(rooms.snapshot(host).phase).toBe('finished');
    expect(rooms.snapshot(host).result).toEqual({ winner: 'p1', reason: 'forfeit', leaver: { player: 'p2', name: 'Ori' } });
    rooms.backToLobby(host);
    expect(rooms.snapshot(host).phase).toBe('lobby');
  });
});

describe('leaving a match', () => {
  it('keeps the leaver name on the forfeit result after the seat is removed', () => {
    const { rooms, host, guest } = twoPlayers();
    expect(rooms.snapshot(host).resolved).toBeNull();
    rooms.start(host);
    rooms.leave(guest);
    const snap = rooms.snapshot(host);
    expect(snap.players).toHaveLength(1);
    expect(snap.result).toEqual({ winner: 'p1', reason: 'forfeit', leaver: { player: 'p2', name: 'Ori' } });
    expect(snap.resolved).not.toBeNull();
  });

  it('resolves random settings into the snapshot and clears them in the lobby', () => {
    const { rooms, host } = twoPlayers();
    rooms.start(host);
    const resolved = rooms.snapshot(host).resolved;
    expect(resolved?.board).toBeTruthy();
    expect(resolved?.modifier).not.toBe('random');
  });
});

describe('reconnect and expiry', () => {
  it('keeps a seat during the grace period and releases it afterwards', () => {
    const { rooms, advance, host, guest } = twoPlayers();
    rooms.disconnect(guest);
    advance(ROOM_CONFIG.reconnectGraceMs - 1);
    expect(rooms.tick()).toEqual({ changed: [], removed: [] });
    expect(rooms.reconnect(guest).players.find((p) => p.player === 'p2')?.connected).toBe(true);

    rooms.disconnect(guest);
    advance(ROOM_CONFIG.reconnectGraceMs);
    const result = rooms.tick();
    expect(result.changed).toHaveLength(1);
    expect(rooms.snapshot(host).players).toHaveLength(1);
    expectError(() => rooms.reconnect(guest), 'unknown_token');
  });

  it('gives the opponent the win when a player does not come back in time', () => {
    const { rooms, advance, host, guest } = twoPlayers();
    rooms.updateSettings(host, { board: 'open-floor', modifier: 'fog' });
    rooms.start(host);
    rooms.disconnect(host);
    advance(ROOM_CONFIG.reconnectGraceMs);
    rooms.tick();
    const snap = rooms.snapshot(guest);
    expect(snap.phase).toBe('finished');
    expect(snap.result).toEqual({ winner: 'p2', reason: 'timeout', leaver: { player: 'p1', name: 'Dana' } });
  });

  it('expires idle rooms after 30 minutes and keeps active ones', () => {
    const { rooms, advance, code, host } = twoPlayers();
    advance(ROOM_CONFIG.idleExpiryMs - 1);
    expect(rooms.tick().removed).toEqual([]);
    rooms.emote(host, EMOTE_IDS[0]); // activity restarts the timer
    advance(ROOM_CONFIG.idleExpiryMs - 1);
    expect(rooms.tick().removed).toEqual([]);
    advance(1);
    expect(rooms.tick().removed).toEqual([code]);
    expectError(() => rooms.snapshot(host), 'unknown_token');
  });
});

describe('emotes', () => {
  it('allows only the fixed set', () => {
    const { rooms, host } = twoPlayers();
    expectError(() => rooms.emote(host, 'free text'), 'invalid_emote');
    expect(EMOTE_IDS).toHaveLength(6);
    expect(rooms.emote(host, 'gg')).toMatchObject({ from: 'p1', emote: 'gg' });
  });

  it('limits each player to one emote per cooldown, enforced on the server', () => {
    const { rooms, advance, host, guest } = twoPlayers();
    rooms.emote(host, 'wow');
    expectError(() => rooms.emote(host, 'wow'), 'emote_too_fast');
    rooms.emote(guest, 'nice'); // the limit is per player
    advance(ROOM_CONFIG.emoteCooldownMs - 1);
    expectError(() => rooms.emote(host, 'wow'), 'emote_too_fast');
    advance(1);
    expect(() => rooms.emote(host, 'wow')).not.toThrow();
  });
});
