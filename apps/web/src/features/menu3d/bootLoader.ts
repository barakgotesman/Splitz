import { loadSetupCpuScreen } from '../setup';
import { MENU3D_CONFIG } from './config';

/**
 * Really loads what the next screen needs: its code chunk and its sounds. Progress is the share
 * of those jobs that have finished, so the bar on the CRT is honest. A sound that fails to load
 * is skipped (the game plays without it); only the chunk is essential, and its failure is
 * reported by rejecting.
 * @param onProgress - Called with a fraction from 0 to 1 each time a job finishes.
 * @param signal - Aborts the fetches when the player leaves.
 * @returns A promise that settles when everything has loaded.
 * @throws If the screen's code chunk fails to load.
 */
export async function loadBootAssets(onProgress: (fraction: number) => void, signal: AbortSignal): Promise<void> {
  // One job for the chunk, one for the manifest, one per sound. The count is known up front.
  const total = 2 + MENU3D_CONFIG.preloadSounds.length;
  let done = 0;
  /**
   * Counts one finished job.
   * @returns Nothing.
   */
  function finished(): void {
    done += 1;
    onProgress(done / total);
  }

  const chunk = loadSetupCpuScreen().then(finished);
  const sounds = (async (): Promise<void> => {
    try {
      const response = await fetch('/sounds/manifest.json', { signal });
      await response.json();
    } catch {
      // The manifest only tells us which files exist; without it we still try the known ids.
    }
    finished();
    await Promise.all(
      MENU3D_CONFIG.preloadSounds.map(async (id) => {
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
