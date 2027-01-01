import { SPECIAL_MODIFIER_IDS, createRng, pickRandom } from '@splitz/shared';
import type { BoardId, ModifierId, Rng } from '@splitz/shared';
import { z } from 'zod';
import { BLOB_IDS, BOARD_IDS, RANDOM } from './config';
import type { SetupConfig } from './config';

/** A setup whose random picks have been decided. */
export interface ResolvedSetup extends Omit<SetupConfig, 'board' | 'modifier'> {
  readonly board: BoardId;
  readonly modifier: ModifierId;
}

/**
 * Decides the random board and modifier of a setup. Called by the Game screen when the match
 * starts, never by the Setup UI, so the result is not known (or previewable) earlier.
 * @param config - The setup from the Setup screen.
 * @param rng - Seeded random source.
 * @returns The setup with a concrete board and modifier.
 */
export function resolveSetup(config: SetupConfig, rng: Rng = createRng(Date.now())): ResolvedSetup {
  // Board is drawn before the modifier so a given seed always yields the same pair. Random never
  // picks the regular game: that is always an explicit choice.
  const board = config.board === RANDOM ? pickRandom(BOARD_IDS, rng) : config.board;
  const modifier = config.modifier === RANDOM ? pickRandom(SPECIAL_MODIFIER_IDS, rng) : config.modifier;
  return { ...config, board, modifier };
}

const setupConfigSchema = z.object({
  mode: z.literal('cpu'),
  blob: z.enum(BLOB_IDS),
  difficulty: z.enum(['easy', 'medium', 'hard']),
  board: z.enum(['open-floor', 'four-pillars', 'the-cross', 'diamond', 'gates', 'random']),
  modifier: z.enum(['none', 'secret-moves', 'shifting-floor', 'power-cards', 'fog', 'random']),
});

/**
 * Validates unknown router state as a setup, so a Game page opened directly cannot crash.
 * @param state - The `location.state` value.
 * @returns The setup, or null when the state is missing or malformed.
 */
export function parseSetupConfig(state: unknown): SetupConfig | null {
  const parsed = setupConfigSchema.safeParse(state);
  return parsed.success ? parsed.data : null;
}
