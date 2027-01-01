import type { BoardId, Difficulty, ModifierId, Outcome, Player } from '@splitz/shared';
import type { BlobId } from '../../storage';
import type { SetupConfig } from '../setup';

/** The names and blobs of the two seats in a same-device game. */
export interface TwoPlayerSeats {
  readonly names: Readonly<Record<Player, string>>;
  readonly blobs: Readonly<Record<Player, BlobId>>;
}

/** What the 2 Players setup screen hands to the Game screen. Random picks are still unresolved. */
export interface TwoPlayerConfig extends TwoPlayerSeats {
  readonly mode: '2p';
  readonly board: BoardId | 'random';
  readonly modifier: ModifierId | 'random';
}

/** Any setup the Game screen can start from. */
export type GameConfig = SetupConfig | TwoPlayerConfig;

/** Who sits in a seat. */
export interface SeatInfo {
  /** `cpu` is the computer, `human` a person on this device. */
  readonly kind: 'human' | 'cpu';
  readonly blob: BlobId;
  /** Name typed by the player in 2 Players; null for the human and the computer in vs-computer mode. */
  readonly name: string | null;
}

/** A setup with every random pick decided, ready to create the match. */
export interface ResolvedGame {
  readonly config: GameConfig;
  readonly board: BoardId;
  readonly modifier: ModifierId;
  readonly seats: Readonly<Record<Player, SeatInfo>>;
  /** The computer's difficulty; null when no seat is the computer. */
  readonly difficulty: Difficulty | null;
  /** Seed of the random source used for the whole match. */
  readonly seed: number;
}

/** What the Game screen hands to the Result screen in the router state when a match ends. */
export interface ResultState {
  /** The setup the match was started from (random picks still unresolved), so "Play again" can reuse it. */
  readonly config: GameConfig;
  readonly outcome: Outcome;
  readonly modifier: ModifierId;
  readonly board: BoardId;
  /** Seed of the match: identifies it, so the Result screen records it only once. */
  readonly seed: number;
}
