import { z } from 'zod';
import type { BoardId, Difficulty, ModifierId } from '@splitz/shared';
import { readJson, writeJson } from './storage';

const SETUP_KEY = 'splitz.setup.cpu';
const SETUP_VERSION = 1;

/** The blobs a player can pick. */
export const BLOB_IDS = ['goop', 'blaze', 'zap', 'plum'] as const;

/** Identifier of a pickable blob. */
export type BlobId = (typeof BLOB_IDS)[number];

/** The remembered choices of the vs-computer setup. Board and modifier may be `random`. */
export interface CpuSetupChoices {
  readonly blob: BlobId;
  readonly difficulty: Difficulty;
  readonly board: BoardId | 'random';
  readonly modifier: ModifierId | 'random';
}

/** Choices used the first time, or when the stored ones are unreadable. */
export const DEFAULT_CPU_SETUP: CpuSetupChoices = {
  blob: 'goop',
  difficulty: 'medium',
  board: 'random',
  modifier: 'random',
};

const setupSchema = z.object({
  version: z.literal(SETUP_VERSION),
  blob: z.enum(BLOB_IDS),
  difficulty: z.enum(['easy', 'medium', 'hard']),
  board: z.enum(['open-floor', 'four-pillars', 'the-cross', 'diamond', 'gates', 'random']),
  modifier: z.enum(['none', 'secret-moves', 'shifting-floor', 'power-cards', 'fog', 'random']),
});

/**
 * Loads the last vs-computer setup choices.
 * @returns The saved choices, or the defaults when nothing valid is stored.
 */
export function loadCpuSetup(): CpuSetupChoices {
  const stored = readJson('local', SETUP_KEY, setupSchema, null);
  if (!stored) return DEFAULT_CPU_SETUP;
  return { blob: stored.blob, difficulty: stored.difficulty, board: stored.board, modifier: stored.modifier };
}

/**
 * Saves the vs-computer setup choices.
 * @param choices - Values to remember.
 * @returns Nothing.
 */
export function saveCpuSetup(choices: CpuSetupChoices): void {
  writeJson('local', SETUP_KEY, { version: SETUP_VERSION, ...choices });
}
