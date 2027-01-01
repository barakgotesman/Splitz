import { opponentOf, stateFromView } from '@splitz/shared';
import type { Match, MatchView } from '@splitz/shared';

/**
 * Rebuilds a playable match from what the server sent to this seat, so the shared engine can answer
 * "what is legal for me" and "what may I target" on the client. It is only ever used to ask
 * questions and to draw: the server keeps the real match and validates every action.
 *
 * - Regular, Shifting Floor and Power Cards views carry the full state, so the match is exact.
 * - Fog carries a board with hidden squares; they count as empty, which is safe because every move
 *   the viewer can make lands within sight (`stateFromView`).
 * - Secret Moves carries the viewer's own pending choice and only who has chosen; the opponent's
 *   choice is a placeholder `none`, so the engine knows that seat is done and never reads it.
 * @param view - What the server sent to this seat.
 * @returns A match equal to the viewer's knowledge of the real one.
 */
export function matchFromView(view: MatchView): Match {
  switch (view.modifier) {
    case 'none':
      return { modifier: 'none', state: view.state };
    case 'shifting-floor':
      return { modifier: 'shifting-floor', state: view.state };
    case 'power-cards':
      return { modifier: 'power-cards', state: view.state };
    case 'fog':
      return { modifier: 'fog', state: stateFromView(view.view) };
    case 'secret-moves': {
      const other = opponentOf(view.viewer);
      const pending = {
        [view.viewer]: view.ownSubmission,
        [other]: view.submitted.includes(other) ? ('none' as const) : null,
      } as Record<'p1' | 'p2', typeof view.ownSubmission>;
      return {
        modifier: 'secret-moves',
        state: {
          board: view.board,
          round: view.round,
          movesSinceSplit: 0,
          pending,
          outcome: view.outcome,
          lastRound: view.lastRound,
        },
      };
    }
  }
}
