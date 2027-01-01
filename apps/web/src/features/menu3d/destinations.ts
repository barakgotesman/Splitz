import { MACHINE_IDS } from '../../rendering/room';
import type { MachineId } from '../../rendering/room';
import type { TranslationKey } from '../../i18n';

/** Where one arcade machine leads, and the words and icon that go with it. */
export interface Destination {
  /** The machine. */
  readonly machine: MachineId;
  /** The route it opens. */
  readonly path: string;
  /** Long label: the dock's accessible name, the label chip and the screen-reader text. */
  readonly menuKey: TranslationKey;
  /** Short label for the dock button. */
  readonly dockKey: TranslationKey;
  /** Short name drawn on the machine's marquee and screen. */
  readonly destKey: TranslationKey;
  /** Material Symbols icon of the dock button. */
  readonly icon: string;
  /** Sounds the destination plays, fetched while the boot bar fills (on top of the shared UI sounds). */
  readonly sounds: readonly string[];
}

/** Every machine and where it leads: the single source for the dock, the routes, the boot and the tests. */
export const DESTINATIONS: Readonly<Record<MachineId, Destination>> = {
  hero: { machine: 'hero', path: '/setup/cpu', menuKey: 'room.menu.cpu', dockKey: 'room.dock.cpu', destKey: 'room.dest.cpu', icon: 'smart_toy', sounds: ['match_start', 'your_turn', 'move_split', 'move_jump'] },
  twoStick: { machine: 'twoStick', path: '/setup/2p', menuKey: 'room.menu.twoPlayers', dockKey: 'room.dock.twoPlayers', destKey: 'room.dest.twoPlayers', icon: 'group', sounds: ['match_start', 'pass_turn', 'move_split'] },
  online: { machine: 'online', path: '/join', menuKey: 'room.menu.online', dockKey: 'room.dock.online', destKey: 'room.dest.online', icon: 'public', sounds: ['emote_pop', 'your_turn'] },
  hiScore: { machine: 'hiScore', path: '/scoreboard', menuKey: 'room.menu.scoreboard', dockKey: 'room.dock.scoreboard', destKey: 'room.dest.scoreboard', icon: 'trophy', sounds: ['win', 'lose'] },
  kiosk: { machine: 'kiosk', path: '/how-to-play', menuKey: 'room.menu.howTo', dockKey: 'room.dock.howTo', destKey: 'room.dest.howTo', icon: 'menu_book', sounds: ['piece_select'] },
};

/** The machines in dock order (left to right in English). */
export const DESTINATION_LIST: readonly Destination[] = MACHINE_IDS.map((id) => DESTINATIONS[id]);

/**
 * Tells whether a stored or received string is a machine id.
 * @param value - Any string, or null.
 * @returns True when it names a machine.
 */
export function isMachineId(value: string | null | undefined): value is MachineId {
  return typeof value === 'string' && (MACHINE_IDS as readonly string[]).includes(value);
}

/**
 * Finds the machine whose destination is the given route.
 * @param pathname - The current path, for example "/scoreboard".
 * @returns The machine, or null when the path is not a menu destination (the room itself, the game, a lobby).
 */
export function machineForPath(pathname: string): MachineId | null {
  const clean = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  return DESTINATION_LIST.find((destination) => destination.path === clean)?.machine ?? null;
}

/**
 * Moves the selection along the machines for the arrow keys, wrapping at both ends.
 * @param current - The machine now selected, or null for none.
 * @param step - 1 for the next machine, -1 for the previous one.
 * @returns The machine to select.
 */
export function stepMachine(current: MachineId | null, step: 1 | -1): MachineId {
  const index = current === null ? (step === 1 ? -1 : 0) : MACHINE_IDS.indexOf(current);
  const next = (index + step + MACHINE_IDS.length) % MACHINE_IDS.length;
  return MACHINE_IDS[next] ?? 'hero';
}
