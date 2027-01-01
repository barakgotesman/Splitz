import { z } from 'zod';
import type { BoardId, ModifierId } from '@splitz/shared';
import { BLOB_IDS } from './setupChoices';
import type { BlobId } from './setupChoices';
import { readJson, writeJson } from './storage';

const SETUP_KEY = 'splitz.setup.2p';
const SETUP_VERSION = 1;

/** The remembered choices of the same-device setup. Board and modifier may be `random`. */
export interface TwoPlayerSetupChoices {
  readonly names: { readonly p1: string; readonly p2: string };
  readonly blobs: { readonly p1: BlobId; readonly p2: BlobId };
  readonly board: BoardId | 'random';
  readonly modifier: ModifierId | 'random';
}

/** Choices used the first time, or when the stored ones are unreadable. Names start empty. */
export const DEFAULT_TWO_PLAYER_SETUP: TwoPlayerSetupChoices = {
  names: { p1: '', p2: '' },
  blobs: { p1: 'goop', p2: 'poppy' },
  board: 'random',
  modifier: 'random',
};

// Names are only a convenience to pre-fill, so the stored length limit is loose; the screen validates.
const nameSchema = z.string().max(60);
const blobSchema = z.enum(BLOB_IDS);

const setupSchema = z.object({
  version: z.literal(SETUP_VERSION),
  names: z.object({ p1: nameSchema, p2: nameSchema }),
  blobs: z.object({ p1: blobSchema, p2: blobSchema }).refine((b) => b.p1 !== b.p2),
  board: z.enum(['open-floor', 'four-pillars', 'the-cross', 'diamond', 'gates', 'random']),
  modifier: z.enum(['none', 'secret-moves', 'shifting-floor', 'power-cards', 'fog', 'random']),
});

/**
 * Loads the last same-device setup choices.
 * @returns The saved choices, or the defaults when nothing valid is stored.
 */
export function loadTwoPlayerSetup(): TwoPlayerSetupChoices {
  const stored = readJson('local', SETUP_KEY, setupSchema, null);
  if (!stored) return DEFAULT_TWO_PLAYER_SETUP;
  return { names: stored.names, blobs: stored.blobs, board: stored.board, modifier: stored.modifier };
}

/**
 * Saves the same-device setup choices.
 * @param choices - Values to remember.
 * @returns Nothing.
 */
export function saveTwoPlayerSetup(choices: TwoPlayerSetupChoices): void {
  writeJson('local', SETUP_KEY, { version: SETUP_VERSION, ...choices });
}
