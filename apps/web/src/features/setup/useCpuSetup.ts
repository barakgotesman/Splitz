import { useCallback, useState } from 'react';
import { loadCpuSetup, saveCpuSetup } from '../../storage';
import type { CpuSetupChoices } from '../../storage';
import type { SetupConfig } from './config';

/** What `useCpuSetup` returns. */
export interface CpuSetupState {
  readonly choices: CpuSetupChoices;
  /** Updates one or more choices. */
  readonly update: (patch: Partial<CpuSetupChoices>) => void;
  /** Remembers the choices and returns the config to hand to the Game screen. */
  readonly commit: () => SetupConfig;
}

/**
 * Holds the vs-computer setup choices, starting from the remembered ones.
 * Random picks stay as `random`; they are resolved when the match starts.
 * @returns The choices, an updater and a commit function.
 */
export function useCpuSetup(): CpuSetupState {
  const [choices, setChoices] = useState<CpuSetupChoices>(loadCpuSetup);

  const update = useCallback((patch: Partial<CpuSetupChoices>) => {
    setChoices((prev) => ({ ...prev, ...patch }));
  }, []);

  const commit = useCallback((): SetupConfig => {
    saveCpuSetup(choices);
    return { mode: 'cpu', ...choices };
  }, [choices]);

  return { choices, update, commit };
}
