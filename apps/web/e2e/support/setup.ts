import fs from 'node:fs';
import path from 'node:path';

/**
 * Playwright global setup: clears the previous audit and screenshots so a run never mixes
 * results of different builds.
 * @returns Nothing.
 */
export default function setup(): void {
  const root = path.resolve(import.meta.dirname, '..');
  for (const dir of ['audit', 'screenshots', '.results']) {
    fs.rmSync(path.join(root, dir), { recursive: true, force: true });
  }
}
