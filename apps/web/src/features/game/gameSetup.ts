import { BOARD_IDS, ROOM_CONFIG, SPECIAL_MODIFIER_IDS, createRng, pickRandom } from '@splitz/shared';
import type { Outcome } from '@splitz/shared';
import { z } from 'zod';
import { BLOB_IDS } from '../../storage';
import type { BlobId } from '../../storage';
import { RANDOM, parseSetupConfig, resolveSetup } from '../setup';
import type { GameConfig, ResolvedGame, ResultState, TwoPlayerConfig } from './types';

const blobSchema = z.enum(BLOB_IDS);
const boardSchema = z.enum(['open-floor', 'four-pillars', 'the-cross', 'diamond', 'gates', RANDOM]);
const modifierSchema = z.enum(['none', 'secret-moves', 'shifting-floor', 'power-cards', 'fog', RANDOM]);
const nameSchema = z.string().min(ROOM_CONFIG.nameMinLength).max(ROOM_CONFIG.nameMaxLength);

const twoPlayerSchema = z.object({
  mode: z.literal('2p'),
  names: z.object({ p1: nameSchema, p2: nameSchema }),
  blobs: z.object({ p1: blobSchema, p2: blobSchema }),
  board: boardSchema,
  modifier: modifierSchema,
});

const outcomeSchema = z.object({
  winner: z.enum(['p1', 'p2', 'draw']),
  p1: z.number().int().nonnegative(),
  p2: z.number().int().nonnegative(),
});

/**
 * Validates unknown router state as a game setup (vs computer or 2 players), so the Game page
 * opened directly cannot crash.
 * @param state - The `location.state` value.
 * @returns The setup, or null when the state is missing or malformed.
 */
export function parseGameConfig(state: unknown): GameConfig | null {
  const cpu = parseSetupConfig(state);
  if (cpu) return cpu;
  const parsed = twoPlayerSchema.safeParse(state);
  if (!parsed.success || parsed.data.blobs.p1 === parsed.data.blobs.p2) return null;
  // The schema enums are built from the same id lists as the types, so the cast only narrows strings.
  return parsed.data as TwoPlayerConfig;
}

/**
 * Picks the computer's blob: any blob but the player's, chosen by the seeded random source.
 * @param human - The human's blob.
 * @param pick - Picks one of the remaining blobs.
 * @returns A blob different from the human's.
 */
function cpuBlobFor(human: BlobId, pick: (options: readonly BlobId[]) => BlobId): BlobId {
  return pick(BLOB_IDS.filter((blob) => blob !== human));
}

/**
 * Decides every random pick of a setup when the match starts: board, modifier and the computer's blob.
 * @param config - The setup from a Setup screen.
 * @param seed - Seed of the match's random source; one seed gives one match.
 * @returns The resolved game.
 */
export function resolveGame(config: GameConfig, seed: number = Date.now()): ResolvedGame {
  const rng = createRng(seed);
  if (config.mode === 'cpu') {
    const resolved = resolveSetup(config, rng);
    const cpuBlob = cpuBlobFor(config.blob, (options) => pickRandom(options, rng));
    return {
      config,
      board: resolved.board,
      modifier: resolved.modifier,
      seats: {
        p1: { kind: 'human', blob: config.blob, name: null },
        p2: { kind: 'cpu', blob: cpuBlob, name: null },
      },
      difficulty: config.difficulty,
      seed,
    };
  }
  // Same draw order as the vs-computer setup: board, then modifier.
  const board = config.board === RANDOM ? pickRandom(BOARD_IDS, rng) : config.board;
  const modifier = config.modifier === RANDOM ? pickRandom(SPECIAL_MODIFIER_IDS, rng) : config.modifier;
  return {
    config,
    board,
    modifier,
    seats: {
      p1: { kind: 'human', blob: config.blobs.p1, name: config.names.p1 },
      p2: { kind: 'human', blob: config.blobs.p2, name: config.names.p2 },
    },
    difficulty: null,
    seed,
  };
}

/**
 * Builds the router state for the Result screen.
 * @param game - The game that was played.
 * @param outcome - Its final result.
 * @returns The state to pass to `/result`.
 */
export function buildResultState(game: ResolvedGame, outcome: Outcome): ResultState {
  return { config: game.config, outcome, modifier: game.modifier, board: game.board, seed: game.seed };
}

/**
 * Validates unknown router state as a result, for the Result screen.
 * @param state - The `location.state` value.
 * @returns The result state, or null when missing or malformed.
 */
export function parseResultState(state: unknown): ResultState | null {
  if (typeof state !== 'object' || state === null) return null;
  const record = state as Record<string, unknown>;
  const config = parseGameConfig(record.config);
  const outcome = outcomeSchema.safeParse(record.outcome);
  const board = boardSchema.safeParse(record.board);
  const modifier = modifierSchema.safeParse(record.modifier);
  const seed = z.number().int().safeParse(record.seed);
  if (!config || !outcome.success || !board.success || !modifier.success || !seed.success) return null;
  if (board.data === RANDOM || modifier.data === RANDOM) return null;
  return {
    config,
    outcome: outcome.data,
    board: board.data as ResultState['board'],
    modifier: modifier.data as ResultState['modifier'],
    seed: seed.data,
  };
}

/**
 * Says whether the Modifier Reveal screen comes before the match. A regular game has no modifier
 * to reveal, so it starts straight on the board.
 * @param game - The resolved game.
 * @returns True when the reveal is shown.
 */
export function gameStartsWithReveal(game: ResolvedGame): boolean {
  return game.modifier !== 'none';
}
