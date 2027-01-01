import { parsePlayerName } from '@splitz/shared';
import type { Player } from '@splitz/shared';
import type { TwoPlayerSetupChoices } from '../../storage';
import type { TwoPlayerConfig } from '../game/types';

/** The result of checking the same-device setup. */
export interface TwoPlayerCheck {
  /** Each player's cleaned name, or null when it is empty or too long. */
  readonly names: Readonly<Record<Player, string | null>>;
  /** True when both players picked the same blob. */
  readonly blobClash: boolean;
  /** True when the match can start. */
  readonly valid: boolean;
}

/**
 * Checks the two names and blobs. Names are cleaned by the shared rule (1 to 12 characters after
 * trimming, in any script); blobs must differ.
 * @param choices - The current choices.
 * @returns The check result.
 */
export function checkTwoPlayer(choices: TwoPlayerSetupChoices): TwoPlayerCheck {
  const names = { p1: parsePlayerName(choices.names.p1), p2: parsePlayerName(choices.names.p2) };
  const blobClash = choices.blobs.p1 === choices.blobs.p2;
  return { names, blobClash, valid: names.p1 !== null && names.p2 !== null && !blobClash };
}

/**
 * Builds the config handed to the Game screen. Random board and modifier stay `random`: the Game
 * screen decides them when the match starts.
 * @param choices - The current choices.
 * @returns The config, or null when the choices are not valid.
 */
export function buildTwoPlayerConfig(choices: TwoPlayerSetupChoices): TwoPlayerConfig | null {
  const check = checkTwoPlayer(choices);
  if (!check.valid || check.names.p1 === null || check.names.p2 === null) return null;
  return {
    mode: '2p',
    names: { p1: check.names.p1, p2: check.names.p2 },
    blobs: { p1: choices.blobs.p1, p2: choices.blobs.p2 },
    board: choices.board,
    modifier: choices.modifier,
  };
}
