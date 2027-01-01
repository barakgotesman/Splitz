import { MACHINE_IDS } from '../../rendering/room';
import type { MachineId } from '../../rendering/room';
import { stepMachine } from './destinations';

/**
 * Works out where a key press moves the selection in the dock (or any list of the machines).
 * Left and right follow what the player sees, so in a right-to-left language the arrows swap;
 * up and down always go to the previous and next machine. Enter and Space are not handled here:
 * they press the focused button.
 * @param key - The `KeyboardEvent.key` value.
 * @param current - The machine that has focus now, or null.
 * @param dir - Text direction of the page.
 * @returns The machine to move to, or null when the key does nothing here.
 */
export function dockTarget(key: string, current: MachineId | null, dir: 'ltr' | 'rtl'): MachineId | null {
  const forward = dir === 'rtl' ? 'ArrowLeft' : 'ArrowRight';
  const backward = dir === 'rtl' ? 'ArrowRight' : 'ArrowLeft';
  if (key === forward || key === 'ArrowDown') return stepMachine(current, 1);
  if (key === backward || key === 'ArrowUp') return stepMachine(current, -1);
  if (key === 'Home') return MACHINE_IDS[0] ?? null;
  if (key === 'End') return MACHINE_IDS[MACHINE_IDS.length - 1] ?? null;
  return null;
}
