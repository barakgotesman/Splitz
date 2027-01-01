import { AI_CONFIG } from '../config';
import type { Rng } from './rng';
import { pickRandom } from './rng';
import { applyMove, countPieces, getLegalMoves } from './rules';
import type { GameState, Move, Player } from './types';

/** Computer opponent strength. */
export type Difficulty = 'easy' | 'medium' | 'hard';

/** Thrown inside the search when the time budget runs out. */
class OutOfTime extends Error {}

/**
 * Scores a state from one player's point of view.
 * @param state - Match state.
 * @param me - Player the score is for.
 * @returns Piece difference, or +/- winScore (adjusted by margin) for a finished match.
 */
export function evaluate(state: GameState, me: Player): number {
  const opp = me === 'p1' ? 'p2' : 'p1';
  const diff = countPieces(state.board, me) - countPieces(state.board, opp);
  if (!state.outcome) return diff;
  if (state.outcome.winner === 'draw') return 0;
  return state.outcome.winner === me ? AI_CONFIG.winScore + diff : -AI_CONFIG.winScore + diff;
}

/**
 * Orders moves best-first by immediate result so alpha-beta prunes more.
 * @param state - Match state.
 * @param moves - Legal moves for the current player.
 * @returns Pairs of move and the state after playing it, best first for the mover.
 */
function orderedChildren(state: GameState, moves: readonly Move[]): Array<{ move: Move; next: GameState }> {
  const me = state.current;
  return moves
    .map((move) => ({ move, next: applyMove(state, move) }))
    .sort((a, b) => evaluate(b.next, me) - evaluate(a.next, me));
}

/**
 * Alpha-beta search. The mover can stay the same after a pass, so the side to
 * maximise is decided per node rather than by alternating.
 * @param state - Node to search.
 * @param depth - Remaining plies.
 * @param alpha - Best score the maximiser is already guaranteed.
 * @param beta - Best score the minimiser is already guaranteed.
 * @param me - Player the scores are for.
 * @param deadline - Timestamp after which to abort, or null for no limit.
 * @param now - Clock in milliseconds.
 * @returns The score of the node for `me`.
 * @throws OutOfTime when the deadline passes.
 */
function search(
  state: GameState,
  depth: number,
  alpha: number,
  beta: number,
  me: Player,
  deadline: number | null,
  now: () => number,
): number {
  if (deadline !== null && now() > deadline) throw new OutOfTime();
  if (depth === 0 || state.outcome) return evaluate(state, me);
  const maximising = state.current === me;
  let best = maximising ? -Infinity : Infinity;
  for (const { next } of orderedChildren(state, getLegalMoves(state))) {
    const score = search(next, depth - 1, alpha, beta, me, deadline, now);
    if (maximising) {
      best = Math.max(best, score);
      alpha = Math.max(alpha, best);
    } else {
      best = Math.min(best, score);
      beta = Math.min(beta, best);
    }
    if (beta <= alpha) break;
  }
  return best;
}

/**
 * Finds the best root move at a fixed depth.
 * @param state - Position with the AI to move.
 * @param moves - Candidate moves, already ordered.
 * @param depth - Plies to search after the root move.
 * @param deadline - Timestamp after which to abort, or null.
 * @param now - Clock in milliseconds.
 * @returns The best move found.
 * @throws OutOfTime when the deadline passes.
 */
function bestAtDepth(
  state: GameState,
  moves: readonly Move[],
  depth: number,
  deadline: number | null,
  now: () => number,
): Move {
  const me = state.current;
  let best = moves[0] as Move;
  let bestScore = -Infinity;
  for (const move of moves) {
    const score = search(applyMove(state, move), depth - 1, bestScore, Infinity, me, deadline, now);
    if (score > bestScore) {
      bestScore = score;
      best = move;
    }
  }
  return best;
}

/**
 * Chooses a move for the player to move. The AI sees only the public state it is given.
 * @param state - Match state with at least one legal move.
 * @param difficulty - Strength to play at.
 * @param rng - Random source (Easy play and tie-breaking).
 * @param now - Clock in milliseconds; injectable so tests stay deterministic.
 * @returns A legal move.
 * @throws If the current player has no legal move.
 */
export function chooseMove(
  state: GameState,
  difficulty: Difficulty,
  rng: Rng,
  now: () => number = Date.now,
): Move {
  const moves = getLegalMoves(state);
  if (moves.length === 0) throw new Error('No legal move');
  // Shuffled root order makes equal-scoring moves vary between games.
  const shuffled = [...moves].sort(() => rng.next() - 0.5);
  const ordered = orderedChildren(state, shuffled).map((c) => c.move);

  if (difficulty === 'easy') {
    return rng.next() < AI_CONFIG.easyRandomChance ? pickRandom(moves, rng) : (ordered[0] as Move);
  }
  if (difficulty === 'medium') return bestAtDepth(state, ordered, AI_CONFIG.mediumDepth, null, now);

  // Hard: deepen until the budget is spent, keeping the last fully searched answer.
  const deadline = now() + AI_CONFIG.hardBudgetMs;
  let best = ordered[0] as Move;
  try {
    for (let depth = 1; depth <= AI_CONFIG.hardMaxDepth; depth++) {
      best = bestAtDepth(state, ordered, depth, deadline, now);
    }
  } catch (error) {
    if (!(error instanceof OutOfTime)) throw error;
  }
  return best;
}
