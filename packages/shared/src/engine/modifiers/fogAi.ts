import type { Difficulty } from '../ai';
import { chooseMove } from '../ai';
import type { Rng } from '../rng';
import type { Move } from '../types';
import { stateFromView } from './fog';
import type { FogView } from './fog';

/**
 * Chooses a move from a fogged view. The AI receives only the view, never the true
 * state, so it cannot see through the fog. Hidden squares are assumed empty, which makes
 * it underrate threats it cannot see. Destinations are always within sight, so the move
 * is legal on the true board as well.
 * @param view - The AI player's own view.
 * @param difficulty - Strength to play at.
 * @param rng - Random source.
 * @param now - Clock in milliseconds.
 * @returns A legal move.
 * @throws If it is not the viewer's turn or there is no legal move.
 */
export function chooseFogMove(
  view: FogView,
  difficulty: Difficulty,
  rng: Rng,
  now: () => number = Date.now,
): Move {
  if (view.current !== view.viewer) throw new Error('Not your turn');
  return chooseMove(stateFromView(view), difficulty, rng, now);
}
