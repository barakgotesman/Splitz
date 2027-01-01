import { createMatch, play, viewFor, createRng } from '@splitz/shared';
import type { Action, BoardId, Match, ModifierId, Player, RoomSnapshot } from '@splitz/shared';
import { makeSnapshot } from '../../api-client/fakeSocket';

/** A snapshot of a room with a match, and the view it carries. */
export type MatchSnapshot = RoomSnapshot & { readonly view: NonNullable<RoomSnapshot['view']> };

/**
 * Builds a running match, optionally after some actions, for tests.
 * @param modifier - The modifier.
 * @param actions - Actions to play first, as `[seat, action]` pairs.
 * @param board - The layout.
 * @returns The match.
 */
export function matchAfter(modifier: ModifierId, actions: readonly (readonly [Player, Action])[] = [], board: BoardId = 'open-floor'): Match {
  const rng = createRng(5);
  return actions.reduce((match, [seat, action]) => play(match, seat, action, rng), createMatch(modifier, board));
}

/**
 * Builds the snapshot a seat would receive for a match.
 * @param match - The real match.
 * @param seat - Whose snapshot.
 * @param patch - Fields to override (phase, result, players).
 * @returns The snapshot.
 */
export function snapshotFor(match: Match, seat: Player, patch: Partial<RoomSnapshot> = {}): MatchSnapshot {
  return {
    ...makeSnapshot({
      phase: 'playing',
      players: [
        { player: 'p1', name: 'Alex', connected: true, isHost: true, blob: 'goop' },
        { player: 'p2', name: 'דנה', connected: true, isHost: false, blob: 'poppy' },
      ],
      you: { player: seat, isHost: seat === 'p1' },
      settings: { board: 'open-floor', modifier: match.modifier },
      ...patch,
    }),
    view: viewFor(match, seat),
  };
}
