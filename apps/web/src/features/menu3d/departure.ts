import type { MachineId } from '../../rendering/room';
import { loadLastMachine, saveLastMachine } from '../../storage';
import { isMachineId } from './destinations';

/**
 * The machine the player walked into during this visit. It lives only in memory on purpose: a page
 * reload starts at the doorway, while going to a screen and coming Back (even through a match)
 * plays the way out of that same machine, so the room feels like one continuous place.
 */
let departedFrom: MachineId | null = null;

/**
 * Records that the player left the room through a machine, and remembers it as the last one used.
 * @param machine - The machine.
 * @returns Nothing.
 */
export function markDeparture(machine: MachineId): void {
  departedFrom = machine;
  saveLastMachine(machine);
}

/**
 * Takes the pending return, if any: the room calls this once when it appears.
 * @returns The machine the player left through, or null on a first visit or after a reload.
 */
export function consumeDeparture(): MachineId | null {
  const machine = departedFrom;
  departedFrom = null;
  return machine;
}

/**
 * Reads the machine used last, from earlier visits too. The room lights it up at the doorway.
 * @returns The machine, or null when none is stored.
 */
export function lastMachine(): MachineId | null {
  const stored = loadLastMachine();
  return isMachineId(stored) ? stored : null;
}
