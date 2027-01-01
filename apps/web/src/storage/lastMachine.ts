import { z } from 'zod';
import { readJson, removeKey, writeJson } from './storage';

const LAST_MACHINE_KEY = 'splitz.room.lastMachine';
const LAST_MACHINE_VERSION = 1;

const lastMachineSchema = z.object({
  version: z.literal(LAST_MACHINE_VERSION),
  // The id is checked by the 3D menu against its own list of machines; here it only has to be a short word.
  machine: z.string().min(1).max(32),
});

/**
 * Loads the id of the arcade machine the player used last in the 3D menu.
 * @returns The machine id, or null when none is stored (or the data is unreadable).
 */
export function loadLastMachine(): string | null {
  const stored = readJson('local', LAST_MACHINE_KEY, lastMachineSchema, null);
  return stored ? stored.machine : null;
}

/**
 * Remembers the machine the player just used, so the room can focus it the next time.
 * @param machine - The machine id.
 * @returns Nothing.
 */
export function saveLastMachine(machine: string): void {
  writeJson('local', LAST_MACHINE_KEY, { version: LAST_MACHINE_VERSION, machine });
}

/**
 * Forgets the remembered machine.
 * @returns Nothing.
 */
export function clearLastMachine(): void {
  removeKey('local', LAST_MACHINE_KEY);
}
