import type { BlobId } from '../config';
import type { MatchView } from '../engine/modifiers/match';
import type { BoardId, Player } from '../engine/types';
import type { ModifierId } from '../engine/modifiers/match';

/** Machine-readable errors. The server sends these codes; clients show their own text. */
export type RoomErrorCode =
  | 'room_not_found'
  | 'room_full'
  | 'invalid_code'
  | 'invalid_name'
  | 'unknown_token'
  | 'not_host'
  | 'need_two_players'
  | 'wrong_phase'
  | 'invalid_settings'
  | 'invalid_action'
  | 'invalid_emote'
  | 'emote_too_fast'
  | 'blob_taken'
  | 'invalid_request';

/** What the host can choose in the lobby. `random` is resolved when the match starts. */
export interface RoomSettings {
  readonly board: BoardId | 'random';
  readonly modifier: ModifierId | 'random';
}

/** Where a room is in its life. */
export type RoomPhase = 'lobby' | 'playing' | 'finished';

/** How a finished online match ended. */
export interface RoomResult {
  readonly winner: Player | 'draw';
  /** `normal` = played out, `forfeit` = a player left, `timeout` = a player did not reconnect in time. */
  readonly reason: 'normal' | 'forfeit' | 'timeout';
  /**
   * Who left, for `forfeit` and `timeout` (null for a normal finish). The name is kept here
   * because the seat itself is removed when a player leaves.
   */
  readonly leaver: { readonly player: Player; readonly name: string } | null;
}

/** One seat in a room, as every player in it may see it. */
export interface RoomPlayer {
  readonly player: Player;
  readonly name: string;
  readonly connected: boolean;
  readonly isHost: boolean;
  /** The character this seat plays. The two seats always differ. */
  readonly blob: BlobId;
}

/** The board and modifier a match actually uses, once `random` has been resolved. */
export interface ResolvedSettings {
  readonly board: BoardId;
  readonly modifier: ModifierId;
}

/** What one seat is told about its room. The only thing sent to that seat's client. */
export interface RoomSnapshot {
  readonly code: string;
  readonly phase: RoomPhase;
  readonly settings: RoomSettings;
  readonly players: readonly RoomPlayer[];
  readonly you: { readonly player: Player; readonly isHost: boolean };
  /** The match as this seat may see it; null in the lobby. */
  readonly view: MatchView | null;
  readonly result: RoomResult | null;
  /** The resolved board and modifier while playing or finished; null in the lobby. */
  readonly resolved: ResolvedSettings | null;
}
