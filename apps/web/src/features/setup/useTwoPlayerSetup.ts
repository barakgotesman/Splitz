import { useCallback, useState } from 'react';
import type { Player } from '@splitz/shared';
import { loadTwoPlayerSetup, saveTwoPlayerSetup } from '../../storage';
import type { BlobId, TwoPlayerSetupChoices } from '../../storage';
import type { TwoPlayerConfig } from '../game/types';
import type { BoardChoice, ModifierChoice } from './config';
import { buildTwoPlayerConfig, checkTwoPlayer } from './twoPlayer';
import type { TwoPlayerCheck } from './twoPlayer';

/** What `useTwoPlayerSetup` returns. */
export interface TwoPlayerSetupState {
  readonly choices: TwoPlayerSetupChoices;
  /** The live check of names and blobs. */
  readonly check: TwoPlayerCheck;
  /** True once Start was pressed with invalid choices: name errors are shown from then on. */
  readonly showErrors: boolean;
  readonly setName: (player: Player, name: string) => void;
  /** Picks a blob for a player. A blob the other player holds is refused. */
  readonly setBlob: (player: Player, blob: BlobId) => void;
  readonly setBoard: (board: BoardChoice) => void;
  readonly setModifier: (modifier: ModifierChoice) => void;
  /** Remembers the choices and returns the config for the Game screen, or null (and shows errors) when invalid. */
  readonly commit: () => TwoPlayerConfig | null;
}

/**
 * Holds the same-device setup choices, starting from the remembered ones.
 * Random picks stay as `random`; they are resolved when the match starts.
 * @returns The choices, their check and the updaters.
 */
export function useTwoPlayerSetup(): TwoPlayerSetupState {
  const [choices, setChoices] = useState<TwoPlayerSetupChoices>(loadTwoPlayerSetup);
  const [showErrors, setShowErrors] = useState(false);

  const setName = useCallback((player: Player, name: string) => {
    setChoices((prev) => ({ ...prev, names: { ...prev.names, [player]: name } }));
  }, []);

  const setBlob = useCallback((player: Player, blob: BlobId) => {
    const other: Player = player === 'p1' ? 'p2' : 'p1';
    setChoices((prev) => (prev.blobs[other] === blob ? prev : { ...prev, blobs: { ...prev.blobs, [player]: blob } }));
  }, []);

  const setBoard = useCallback((board: BoardChoice) => setChoices((prev) => ({ ...prev, board })), []);
  const setModifier = useCallback((modifier: ModifierChoice) => setChoices((prev) => ({ ...prev, modifier })), []);

  const commit = useCallback((): TwoPlayerConfig | null => {
    const config = buildTwoPlayerConfig(choices);
    if (!config) {
      setShowErrors(true);
      return null;
    }
    // Remember the cleaned names, so the next visit starts with them.
    saveTwoPlayerSetup({ ...choices, names: config.names });
    return config;
  }, [choices]);

  return { choices, check: checkTwoPlayer(choices), showErrors, setName, setBlob, setBoard, setModifier, commit };
}
