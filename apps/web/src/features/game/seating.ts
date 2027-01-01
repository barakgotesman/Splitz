import { actingPlayers } from '@splitz/shared';
import type { Match, ModifierId, Player } from '@splitz/shared';
import type { ResolvedGame } from './types';

/** Modifiers where one player must not see the other's screen, so same-device games need a hand-over. */
const HIDDEN_INFO_MODIFIERS: readonly ModifierId[] = ['secret-moves', 'fog'];

/**
 * Finds the seat whose screen is shown. Against the computer that is always the human's seat. On
 * one device it is the seat that must act now, so each player sees only their own view.
 * @param game - The resolved game.
 * @param match - The current match.
 * @returns The seat to show.
 */
export function viewerSeat(game: ResolvedGame, match: Match): Player {
  const humans = (['p1', 'p2'] as const).filter((seat) => game.seats[seat].kind === 'human');
  const acting = actingPlayers(match).filter((seat) => humans.includes(seat));
  return acting[0] ?? humans[0] ?? 'p1';
}

/**
 * Says whether the screen must be covered by a "pass the device" message before the viewer may look.
 * Only same-device games with hidden information need it (Secret Moves and Fog).
 * @param game - The resolved game.
 * @param shown - The seat that has already seen its screen since the last hand-over, or null at the start.
 * @param viewer - The seat about to be shown.
 * @returns True when the device must be handed over first.
 */
export function handoverRequired(game: ResolvedGame, shown: Player | null, viewer: Player): boolean {
  const sameDevice = game.seats.p1.kind === 'human' && game.seats.p2.kind === 'human';
  return sameDevice && HIDDEN_INFO_MODIFIERS.includes(game.modifier) && shown !== viewer;
}

/**
 * Picks the seat the computer plays, if any.
 * @param game - The resolved game.
 * @returns The computer's seat, or null for a same-device game.
 */
export function cpuSeat(game: ResolvedGame): Player | null {
  return (['p1', 'p2'] as const).find((seat) => game.seats[seat].kind === 'cpu') ?? null;
}
