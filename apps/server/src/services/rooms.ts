import { BLOB_IDS, BOARD_IDS, EMOTE_IDS, MODIFIER_IDS, ROOM_CONFIG, SPECIAL_MODIFIER_IDS, createMatch, generateRoomCode, matchOutcome, parsePlayerName, parseRoomCode, pickRandom, play, viewFor } from '@splitz/shared';
import type {
  Action,
  BlobId,
  EmoteId,
  Match,
  Player,
  Rng,
  RoomErrorCode,
  RoomPhase,
  RoomResult,
  RoomSettings,
  RoomSnapshot,
  ResolvedSettings,
} from '@splitz/shared';

/** An expected failure of a room operation. */
export class RoomError extends Error {
  /**
   * Creates the error.
   * @param code - What went wrong, as a locale-friendly code.
   */
  constructor(readonly code: RoomErrorCode) {
    super(code);
  }
}

/** Things the service needs from outside, so it stays testable. */
export interface RoomDeps {
  /** Clock in milliseconds. */
  readonly now: () => number;
  /** Randomness for room codes and random settings. */
  readonly rng: Rng;
  /** Creates an unguessable seat token (use a cryptographic source in production). */
  readonly newToken: () => string;
}

/** The default lobby settings: everything random. */
export const DEFAULT_SETTINGS: RoomSettings = { board: 'random', modifier: 'random' };

interface Seat {
  token: string;
  name: string;
  player: Player;
  blob: BlobId;
  connected: boolean;
  disconnectedAt: number | null;
  lastEmoteAt: number | null;
}

interface Room {
  code: string;
  seats: Seat[];
  hostToken: string | null;
  settings: RoomSettings;
  phase: RoomPhase;
  match: Match | null;
  /** Board and modifier chosen when the match started (random settings resolved). */
  resolved: ResolvedSettings | null;
  result: RoomResult | null;
  lastActivity: number;
}

/**
 * In-memory rooms: lobby, host rules, reconnect grace, forfeits, emotes and expiry.
 * It never touches sockets; a thin layer calls it and broadcasts snapshots.
 */
export class RoomService {
  private readonly rooms = new Map<string, Room>();
  private readonly tokens = new Map<string, string>();

  /**
   * Creates the service.
   * @param deps - Clock, randomness and token source.
   */
  constructor(private readonly deps: RoomDeps) {}

  /**
   * Creates a room and seats its host as player 1.
   * @param rawName - Host name as typed.
   * @param blob - The host's requested character; the first free one when missing.
   * @returns The room code and the host's seat token.
   * @throws RoomError `invalid_name`.
   */
  createRoom(rawName: string, blob?: BlobId): { code: string; token: string } {
    const name = this.cleanName(rawName);
    let code = generateRoomCode(this.deps.rng);
    while (this.rooms.has(code)) code = generateRoomCode(this.deps.rng);
    const room: Room = {
      code,
      seats: [],
      hostToken: null,
      settings: DEFAULT_SETTINGS,
      phase: 'lobby',
      match: null,
      resolved: null,
      result: null,
      lastActivity: this.deps.now(),
    };
    this.rooms.set(code, room);
    const seat = this.addSeat(room, name, 'p1', blob);
    room.hostToken = seat.token;
    return { code, token: seat.token };
  }

  /**
   * Seats a second player.
   * @param rawCode - Room code as typed or taken from an invite URL.
   * @param rawName - Player name as typed.
   * @param blob - Requested character; when the host already has it, the first free one is given.
   * @returns The room code and the new seat token.
   * @throws RoomError `invalid_code`, `invalid_name`, `room_not_found` or `room_full`.
   */
  joinRoom(rawCode: string, rawName: string, blob?: BlobId): { code: string; token: string } {
    const code = parseRoomCode(rawCode);
    if (!code) throw new RoomError('invalid_code');
    const name = this.cleanName(rawName);
    const room = this.rooms.get(code);
    if (!room) throw new RoomError('room_not_found');
    if (room.seats.length >= 2 || room.phase !== 'lobby') throw new RoomError('room_full');
    const free: Player = room.seats.some((s) => s.player === 'p1') ? 'p2' : 'p1';
    const seat = this.addSeat(room, name, free, blob);
    this.touch(room);
    return { code, token: seat.token };
  }

  /**
   * Marks a seat connected again within the grace period.
   * @param token - The seat token kept in the client's sessionStorage.
   * @returns The seat's current snapshot.
   * @throws RoomError `unknown_token` when the seat was already released.
   */
  reconnect(token: string): RoomSnapshot {
    const { room, seat } = this.mustSeat(token);
    seat.connected = true;
    seat.disconnectedAt = null;
    this.touch(room);
    return this.snapshotOf(room, seat);
  }

  /**
   * Starts the reconnect countdown for a seat whose socket dropped.
   * @param token - The seat token.
   */
  disconnect(token: string): void {
    const found = this.find(token);
    if (!found || !found.seat.connected) return;
    found.seat.connected = false;
    found.seat.disconnectedAt = this.deps.now();
    this.touch(found.room);
  }

  /**
   * Leaves on purpose. In the lobby the seat is freed (and the host passes on); in a match
   * the opponent wins.
   * @param token - The seat token.
   * @throws RoomError `unknown_token`.
   */
  leave(token: string): void {
    const { room, seat } = this.mustSeat(token);
    if (room.phase === 'playing') this.finishByForfeit(room, seat, 'forfeit');
    this.removeSeat(room, seat);
  }

  /**
   * Changes a seat's character while the room is in its lobby.
   * @param token - The caller's seat token.
   * @param blob - The character wanted.
   * @throws RoomError `wrong_phase` outside the lobby, or `blob_taken` when the other seat has it.
   */
  changeBlob(token: string, blob: BlobId): void {
    const { room, seat } = this.mustSeat(token);
    if (room.phase !== 'lobby') throw new RoomError('wrong_phase');
    if (room.seats.some((s) => s !== seat && s.blob === blob)) throw new RoomError('blob_taken');
    seat.blob = blob;
    this.touch(room);
  }

  /**
   * Changes lobby settings. Host only.
   * @param token - The caller's seat token.
   * @param settings - The new settings.
   * @throws RoomError `not_host`, `wrong_phase` or `invalid_settings`.
   */
  updateSettings(token: string, settings: RoomSettings): void {
    const { room } = this.mustHost(token);
    if (room.phase !== 'lobby') throw new RoomError('wrong_phase');
    const boardOk = settings.board === 'random' || BOARD_IDS.includes(settings.board);
    const modifierOk = settings.modifier === 'random' || MODIFIER_IDS.includes(settings.modifier);
    if (!boardOk || !modifierOk) throw new RoomError('invalid_settings');
    room.settings = { board: settings.board, modifier: settings.modifier };
    this.touch(room);
  }

  /**
   * Starts the match. Host only, and both seats must be filled.
   * @param token - The caller's seat token.
   * @throws RoomError `not_host`, `wrong_phase` or `need_two_players`.
   */
  start(token: string): void {
    const { room } = this.mustHost(token);
    if (room.phase !== 'lobby') throw new RoomError('wrong_phase');
    if (room.seats.length < 2) throw new RoomError('need_two_players');
    const board = room.settings.board === 'random' ? pickRandom(BOARD_IDS, this.deps.rng) : room.settings.board;
    const modifier =
      room.settings.modifier === 'random' ? pickRandom(SPECIAL_MODIFIER_IDS, this.deps.rng) : room.settings.modifier;
    room.match = createMatch(modifier, board);
    room.resolved = { board, modifier };
    room.phase = 'playing';
    room.result = null;
    this.touch(room);
  }

  /**
   * Plays an action for a seat. The shared engine validates it; the client is never trusted.
   * @param token - The caller's seat token.
   * @param action - Move, card or pass.
   * @param rng - Random source for modifiers that need it (Shifting Floor).
   * @throws RoomError `wrong_phase` or `invalid_action`.
   */
  act(token: string, action: Action, rng: Rng = this.deps.rng): void {
    const { room, seat } = this.mustSeat(token);
    if (room.phase !== 'playing' || !room.match) throw new RoomError('wrong_phase');
    try {
      room.match = play(room.match, seat.player, action, rng);
    } catch {
      throw new RoomError('invalid_action');
    }
    const outcome = matchOutcome(room.match);
    if (outcome) {
      room.phase = 'finished';
      room.result = { winner: outcome.winner, reason: 'normal', leaver: null };
    }
    this.touch(room);
  }

  /**
   * Sends an emote. A fixed set only, and at most one per cooldown period per player.
   * @param token - The caller's seat token.
   * @param emote - One of the fixed emote ids.
   * @returns Who sent it and which emote, for the socket layer to broadcast.
   * @throws RoomError `invalid_emote` or `emote_too_fast`.
   */
  emote(token: string, emote: string): { code: string; from: Player; emote: EmoteId } {
    const { room, seat } = this.mustSeat(token);
    if (!(EMOTE_IDS as readonly string[]).includes(emote)) throw new RoomError('invalid_emote');
    const now = this.deps.now();
    if (seat.lastEmoteAt !== null && now - seat.lastEmoteAt < ROOM_CONFIG.emoteCooldownMs) {
      throw new RoomError('emote_too_fast');
    }
    seat.lastEmoteAt = now;
    this.touch(room);
    return { code: room.code, from: seat.player, emote: emote as EmoteId };
  }

  /**
   * Returns a finished room to its lobby for another match. Host only.
   * @param token - The caller's seat token.
   * @throws RoomError `not_host` or `wrong_phase`.
   */
  backToLobby(token: string): void {
    const { room } = this.mustHost(token);
    if (room.phase !== 'finished') throw new RoomError('wrong_phase');
    room.phase = 'lobby';
    room.match = null;
    room.resolved = null;
    room.result = null;
    this.touch(room);
  }

  /**
   * Builds what one seat may know about its room.
   * @param token - The seat token.
   * @returns The seat's snapshot.
   * @throws RoomError `unknown_token`.
   */
  snapshot(token: string): RoomSnapshot {
    const { room, seat } = this.mustSeat(token);
    return this.snapshotOf(room, seat);
  }

  /**
   * Lists the seat tokens of a room so the socket layer can broadcast a fresh snapshot to each.
   * @param code - Room code.
   * @returns Tokens of the seats currently in the room.
   */
  seatTokens(code: string): string[] {
    return this.rooms.get(code)?.seats.map((s) => s.token) ?? [];
  }

  /**
   * Applies time: drops idle rooms, and resolves seats that stayed disconnected past the
   * grace period (a lobby seat is freed; in a match the opponent wins).
   * @returns Codes of rooms that changed and codes of rooms that were removed.
   */
  tick(): { changed: string[]; removed: string[] } {
    const now = this.deps.now();
    const changed: string[] = [];
    const removed: string[] = [];
    for (const room of [...this.rooms.values()]) {
      if (now - room.lastActivity >= ROOM_CONFIG.idleExpiryMs) {
        this.deleteRoom(room);
        removed.push(room.code);
        continue;
      }
      const expired = room.seats
        .filter((s) => !s.connected && s.disconnectedAt !== null && now - s.disconnectedAt >= ROOM_CONFIG.reconnectGraceMs)
        .sort((a, b) => (a.disconnectedAt ?? 0) - (b.disconnectedAt ?? 0));
      for (const seat of expired) {
        if (room.phase === 'playing') this.finishByForfeit(room, seat, 'timeout');
        this.removeSeat(room, seat);
      }
      if (expired.length > 0) (this.rooms.has(room.code) ? changed : removed).push(room.code);
    }
    return { changed, removed };
  }

  /**
   * Cleans a typed name.
   * @param raw - Name as typed.
   * @returns The cleaned name.
   * @throws RoomError `invalid_name`.
   */
  private cleanName(raw: string): string {
    const name = parsePlayerName(raw);
    if (!name) throw new RoomError('invalid_name');
    return name;
  }

  /**
   * Adds a seat to a room and indexes its token.
   * @param room - Room to join.
   * @param name - Cleaned name.
   * @param player - Seat to take.
   * @param wanted - Requested character; falls back to the first free one when taken or missing.
   * @returns The new seat.
   */
  private addSeat(room: Room, name: string, player: Player, wanted?: BlobId): Seat {
    // Two players never share a character, so a taken request quietly becomes the first free one.
    const taken = new Set(room.seats.map((s) => s.blob));
    const blob = wanted && !taken.has(wanted) ? wanted : (BLOB_IDS.find((id) => !taken.has(id)) ?? BLOB_IDS[0]);
    const seat: Seat = {
      token: this.deps.newToken(),
      name,
      player,
      blob,
      connected: true,
      disconnectedAt: null,
      lastEmoteAt: null,
    };
    room.seats.push(seat);
    this.tokens.set(seat.token, room.code);
    return seat;
  }

  /**
   * Removes a seat, passes the host role on, and deletes an empty room.
   * @param room - The room.
   * @param seat - Seat to remove.
   */
  private removeSeat(room: Room, seat: Seat): void {
    room.seats = room.seats.filter((s) => s !== seat);
    this.tokens.delete(seat.token);
    if (room.hostToken === seat.token) room.hostToken = room.seats[0]?.token ?? null;
    if (room.seats.length === 0) this.deleteRoom(room);
    else this.touch(room);
  }

  /**
   * Ends a running match because a player left or timed out.
   * @param room - The room.
   * @param loser - The seat that left; its name is copied onto the result because the seat is removed next.
   * @param reason - Why the match ended.
   */
  private finishByForfeit(room: Room, loser: Seat, reason: 'forfeit' | 'timeout'): void {
    room.phase = 'finished';
    room.result = {
      winner: loser.player === 'p1' ? 'p2' : 'p1',
      reason,
      leaver: { player: loser.player, name: loser.name },
    };
  }

  /**
   * Deletes a room and its token index.
   * @param room - Room to delete.
   */
  private deleteRoom(room: Room): void {
    for (const seat of room.seats) this.tokens.delete(seat.token);
    this.rooms.delete(room.code);
  }

  /**
   * Records activity so the idle timer restarts.
   * @param room - The room.
   */
  private touch(room: Room): void {
    room.lastActivity = this.deps.now();
  }

  /**
   * Looks up a seat by token.
   * @param token - Seat token.
   * @returns The room and seat, or null.
   */
  private find(token: string): { room: Room; seat: Seat } | null {
    const room = this.rooms.get(this.tokens.get(token) ?? '');
    const seat = room?.seats.find((s) => s.token === token);
    return room && seat ? { room, seat } : null;
  }

  /**
   * Looks up a seat or fails.
   * @param token - Seat token.
   * @returns The room and seat.
   * @throws RoomError `unknown_token`.
   */
  private mustSeat(token: string): { room: Room; seat: Seat } {
    const found = this.find(token);
    if (!found) throw new RoomError('unknown_token');
    return found;
  }

  /**
   * Looks up a seat that must be the host.
   * @param token - Seat token.
   * @returns The room and seat.
   * @throws RoomError `unknown_token` or `not_host`.
   */
  private mustHost(token: string): { room: Room; seat: Seat } {
    const found = this.mustSeat(token);
    if (found.room.hostToken !== token) throw new RoomError('not_host');
    return found;
  }

  /**
   * Builds a seat's snapshot.
   * @param room - The room.
   * @param seat - The viewing seat.
   * @returns The snapshot.
   */
  private snapshotOf(room: Room, seat: Seat): RoomSnapshot {
    return {
      code: room.code,
      phase: room.phase,
      settings: room.settings,
      players: room.seats.map((s) => ({
        player: s.player,
        name: s.name,
        connected: s.connected,
        isHost: s.token === room.hostToken,
        blob: s.blob,
      })),
      you: { player: seat.player, isHost: seat.token === room.hostToken },
      view: room.match ? viewFor(room.match, seat.player) : null,
      result: room.result,
      resolved: room.resolved,
    };
  }
}
