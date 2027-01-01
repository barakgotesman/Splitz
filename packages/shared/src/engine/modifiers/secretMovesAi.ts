import { AI_CONFIG } from '../../config';
import type { Difficulty } from '../ai';
import type { Rng } from '../rng';
import { pickRandom } from '../rng';
import { countPieces, legalMovesOn, matchEnded, opponentOf, scoreBoard } from '../rules';
import type { Cell, Move, Player } from '../types';
import { resolveMoves } from './secretMoves';

/**
 * Scores a board for a player after a round.
 * @param board - Board after the round.
 * @param me - Player the score is for.
 * @param movesSinceSplit - Rounds without a split after this round.
 * @returns Piece difference, or +/- winScore when the match just ended.
 */
function scoreRound(board: readonly Cell[], me: Player, movesSinceSplit: number): number {
  const diff = countPieces(board, me) - countPieces(board, opponentOf(me));
  if (!matchEnded(board, movesSinceSplit)) return diff;
  const { winner } = scoreBoard(board);
  if (winner === 'draw') return 0;
  return winner === me ? AI_CONFIG.winScore + diff : -AI_CONFIG.winScore + diff;
}

/**
 * Scores one of my moves against every reply the opponent could make (or no move at all).
 * @param board - Board both players choose from.
 * @param me - The AI's seat.
 * @param mine - The move being scored.
 * @param theirs - The opponent's legal moves.
 * @param movesSinceSplit - Current rounds without a split.
 * @returns The worst score over the opponent's replies, and the average over them.
 */
function scoreAgainstReplies(
  board: readonly Cell[],
  me: Player,
  mine: Move,
  theirs: readonly Move[],
  movesSinceSplit: number,
): { worst: number; mean: number } {
  const replies: Array<Move | null> = theirs.length > 0 ? [...theirs] : [null];
  let worst = Infinity;
  let total = 0;
  for (const reply of replies) {
    const result = resolveMoves(board, { [me]: mine, [opponentOf(me)]: reply } as Record<Player, Move | null>);
    const score = scoreRound(result.board, me, result.split ? 0 : movesSinceSplit + 1);
    worst = Math.min(worst, score);
    total += score;
  }
  return { worst, mean: total / replies.length };
}

/**
 * Chooses a hidden move. It receives only the shared board, never the opponent's pending
 * choice, so it cannot peek.
 * Easy: greedy on the move alone, sometimes random. Medium: best worst case over the
 * opponent's replies. Hard: same, with the average reply as a tie-break so it also
 * prefers moves that do well against likely replies.
 * @param board - Board both players choose from.
 * @param me - The AI's seat.
 * @param movesSinceSplit - Rounds without a split so far.
 * @param difficulty - Strength to play at.
 * @param rng - Random source.
 * @returns A legal move, or `null` when the AI has no legal move.
 */
export function chooseSecretMove(
  board: readonly Cell[],
  me: Player,
  movesSinceSplit: number,
  difficulty: Difficulty,
  rng: Rng,
): Move | null {
  const mine = legalMovesOn(board, me);
  if (mine.length === 0) return null;
  if (difficulty === 'easy' && rng.next() < AI_CONFIG.easyRandomChance) return pickRandom(mine, rng);

  const theirs = difficulty === 'easy' ? [] : legalMovesOn(board, opponentOf(me));
  let best = pickRandom(mine, rng);
  let bestKey = -Infinity;
  for (const move of mine) {
    const { worst, mean } = scoreAgainstReplies(board, me, move, theirs, movesSinceSplit);
    // Hard weighs the average lightly so the worst case still decides first.
    const key = difficulty === 'hard' ? worst + mean * 0.001 : worst;
    if (key > bestKey) {
      bestKey = key;
      best = move;
    }
  }
  return best;
}
