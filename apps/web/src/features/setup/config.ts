import { BOARD_IDS, MODIFIER_IDS } from '@splitz/shared';
import type { BoardId, Difficulty, ModifierId } from '@splitz/shared';
import type { BlobId } from '../../storage';
import { BLOB_IDS } from '../../storage';
import type { TranslationKey } from '../../i18n';

/** Choice value that means "decide when the match starts". */
export const RANDOM = 'random' as const;

/** A board pick: one layout or random. */
export type BoardChoice = BoardId | typeof RANDOM;

/** A modifier pick: one modifier or random. */
export type ModifierChoice = ModifierId | typeof RANDOM;

/** Difficulties in display order. */
export const DIFFICULTIES: readonly Difficulty[] = ['easy', 'medium', 'hard'];

export { BLOB_IDS, BOARD_IDS, MODIFIER_IDS };
export type { BlobId };

/** Locale keys for each blob: name and the short tagline. */
export const BLOB_KEYS: Readonly<Record<BlobId, { readonly name: TranslationKey; readonly tagline: TranslationKey }>> = {
  goop: { name: 'setup.blob.goop', tagline: 'setup.blob.goop.tag' },
  blaze: { name: 'setup.blob.blaze', tagline: 'setup.blob.blaze.tag' },
  zap: { name: 'setup.blob.zap', tagline: 'setup.blob.zap.tag' },
  plum: { name: 'setup.blob.plum', tagline: 'setup.blob.plum.tag' },
};

/** Locale keys for each difficulty. */
export const DIFFICULTY_KEYS: Readonly<Record<Difficulty, TranslationKey>> = {
  easy: 'setup.difficulty.easy',
  medium: 'setup.difficulty.medium',
  hard: 'setup.difficulty.hard',
};

/** Locale keys for each board layout. */
export const BOARD_KEYS: Readonly<Record<BoardChoice, TranslationKey>> = {
  'open-floor': 'setup.board.openFloor',
  'four-pillars': 'setup.board.fourPillars',
  'the-cross': 'setup.board.theCross',
  diamond: 'setup.board.diamond',
  gates: 'setup.board.gates',
  random: 'setup.random',
};

/** Locale keys for each modifier. */
export const MODIFIER_KEYS: Readonly<Record<ModifierChoice, TranslationKey>> = {
  none: 'setup.modifier.none',
  'secret-moves': 'setup.modifier.secret',
  'shifting-floor': 'setup.modifier.shifting',
  'power-cards': 'setup.modifier.cards',
  fog: 'setup.modifier.fog',
  random: 'setup.random',
};

/** What the Setup screen hands to the Game screen for a vs-computer match. Random picks are still unresolved. */
export interface SetupConfig {
  readonly mode: 'cpu';
  readonly blob: BlobId;
  readonly difficulty: Difficulty;
  readonly board: BoardChoice;
  readonly modifier: ModifierChoice;
}
