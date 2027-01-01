import type { MachineId } from '../../rendering/room';
import { loadHowToPlayScreen } from '../how-to-play';
import { loadJoinScreen } from '../join';
import { loadScoreboardScreen } from '../scoreboard';
import { loadSetupCpuScreen, loadSetupTwoPlayerScreen } from '../setup';
import { MENU3D_CONFIG } from './config';
import { DESTINATIONS } from './destinations';

/** The code chunk loader of each machine's screen: the very import that `React.lazy` uses in the routes. */
export const CHUNK_LOADERS: Readonly<Record<MachineId, () => Promise<unknown>>> = {
  hero: loadSetupCpuScreen,
  twoStick: loadSetupTwoPlayerScreen,
  online: loadJoinScreen,
  hiScore: loadScoreboardScreen,
  kiosk: loadHowToPlayScreen,
};

/**
 * Lists the sounds the boot fetches for a machine: the shared UI sounds and the ones its screen plays.
 * @param machine - The machine.
 * @returns The sound ids, without duplicates.
 */
export function bootSounds(machine: MachineId): readonly string[] {
  return [...new Set([...MENU3D_CONFIG.preloadSounds, ...DESTINATIONS[machine].sounds])];
}

/**
 * Really loads what a machine's screen needs: its code chunk and its sounds. Progress is the share
 * of those jobs that have finished, so the bar on the CRT is honest. A sound that fails to load
 * is skipped (the game plays without it); only the chunk is essential, and its failure is
 * reported by rejecting.
 * @param machine - The machine whose screen is being opened.
 * @param onProgress - Called with a fraction from 0 to 1 each time a job finishes.
 * @param signal - Aborts the fetches when the player leaves.
 * @param loadChunk - Loads the code chunk (the real one by default; tests pass a fake).
 * @returns A promise that settles when everything has loaded.
 * @throws If the screen's code chunk fails to load.
 */
export async function loadBootAssets(
  machine: MachineId,
  onProgress: (fraction: number) => void,
  signal: AbortSignal,
  loadChunk: () => Promise<unknown> = CHUNK_LOADERS[machine],
): Promise<void> {
  const ids = bootSounds(machine);
  // One job for the chunk, one for the manifest, one per sound. The count is known up front.
  const total = 2 + ids.length;
  let done = 0;
  /**
   * Counts one finished job.
   * @returns Nothing.
   */
  function finished(): void {
    done += 1;
    onProgress(done / total);
  }

  const chunk = loadChunk().then(finished);
  const sounds = (async (): Promise<void> => {
    try {
      const response = await fetch('/sounds/manifest.json', { signal });
      await response.json();
    } catch {
      // The manifest only tells us which files exist; without it we still try the known ids.
    }
    finished();
    await Promise.all(
      ids.map(async (id) => {
        try {
          const response = await fetch(`/sounds/${id}.wav`, { signal });
          await response.arrayBuffer();
        } catch {
          // Missing or aborted: skip it.
        }
        finished();
      }),
    );
  })();
  await Promise.all([chunk, sounds]);
}
