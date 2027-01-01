import { BOARD_SIZE, POWER_CONFIG } from '../../config';
import type { Difficulty } from '../ai';
import type { Rng } from '../rng';
import { pickRandom } from '../rng';
import { convertNeighbors, distance, indexOf, legalMovesOn, opponentOf } from '../rules';
import type { Cell, Coord, Move, Player } from '../types';
import { availableCards, canBlock, getPowerLegalMoves } from './powerCards';
import type { Card, CardPlay, PowerCardsState } from './powerCards';

/**
 * Lists the board indexes a move would convert.
 * @param board - Board before the move.
 * @param move - Move to test.
 * @param mover - Player making it.
 * @returns Indexes of enemy pieces that would flip.
 */
function convertedBy(board: readonly Cell[], move: Move, mover: Player): number[] {
  const after = convertNeighbors(board, move.to, mover);
  return after.flatMap((cell, index) => (cell !== board[index] ? [index] : []));
}

/**
 * Converts a board index to a coordinate.
 * @param index - Row-major index.
 * @returns The square.
 */
function coordOfIndex(index: number): Coord {
  return { row: Math.floor(index / BOARD_SIZE), col: index % BOARD_SIZE };
}

/**
 * Picks the move that converts the most pieces (ties broken at random).
 * @param board - Current board.
 * @param moves - Candidate moves.
 * @param mover - Player moving.
 * @param rng - Random source for ties.
 * @returns The best move and its conversion count, or null when there are no moves.
 */
function bestGain(
  board: readonly Cell[],
  moves: readonly Move[],
  mover: Player,
  rng: Rng,
): { move: Move; gain: number } | null {
  let best: { move: Move; gain: number } | null = null;
  const shuffled = [...moves].sort(() => rng.next() - 0.5);
  for (const move of shuffled) {
    const gain = convertedBy(board, move, mover).length;
    if (!best || gain > best.gain) best = { move, gain };
  }
  return best;
}

/**
 * Builds a random valid card play, for Easy.
 * @param state - Current state.
 * @param card - Card to play.
 * @param rng - Random source.
 * @returns A valid play, or null when the card has no valid target.
 */
function randomPlay(state: PowerCardsState, card: Card, rng: Rng): CardPlay | null {
  const { board, current } = state.game;
  if (card === 'double') return { card };
  const squares = board.flatMap((cell, index) =>
    (card === 'shield' ? cell === current : cell === 'empty') ? [coordOfIndex(index)] : [],
  );
  const valid = card === 'block' ? squares.filter((at) => canBlock(state, at)) : squares;
  return valid.length === 0 ? null : { card, at: pickRandom(valid, rng) };
}

/**
 * Decides whether to play a card before the move, using simple per-card heuristics.
 * Only the public state is used. Easy sometimes plays a random card. Medium and Hard use:
 * - Block: wall the square where the opponent's best move would convert many pieces.
 * - Shield: protect the piece the most opponent moves could convert.
 * - Double: use it when an extra split pays off, or in the endgame.
 * @param state - Current state.
 * @param difficulty - Strength to play at.
 * @param rng - Random source.
 * @returns A card play, or null to just move.
 */
export function chooseCardPlay(state: PowerCardsState, difficulty: Difficulty, rng: Rng): CardPlay | null {
  const { game } = state;
  if (game.outcome || state.cardPlayedThisTurn || state.extraSplitDue) return null;
  const me = game.current;
  const cards = availableCards(state, me);
  if (cards.length === 0) return null;

  if (difficulty === 'easy') {
    if (rng.next() >= POWER_CONFIG.easyPlayChance) return null;
    return randomPlay(state, pickRandom(cards, rng), rng);
  }

  const theirMoves = legalMovesOn(game.board, opponentOf(me));
  const mine = bestGain(game.board, getPowerLegalMoves(state), me, rng);

  if (cards.includes('block')) {
    const threat = bestGain(game.board, theirMoves, opponentOf(me), rng);
    const contested = threat && mine && indexOf(mine.move.to) === indexOf(threat.move.to) && mine.gain >= threat.gain;
    if (threat && threat.gain >= POWER_CONFIG.blockMinGain && !contested && canBlock(state, threat.move.to)) {
      return { card: 'block', at: threat.move.to };
    }
  }

  if (cards.includes('shield')) {
    const exposure = new Map<number, number>();
    for (const move of theirMoves) {
      for (const index of convertedBy(game.board, move, opponentOf(me))) {
        exposure.set(index, (exposure.get(index) ?? 0) + 1);
      }
    }
    const [worst] = [...exposure.entries()].sort((a, b) => b[1] - a[1]);
    if (worst && worst[1] >= POWER_CONFIG.shieldMinExposure) return { card: 'shield', at: coordOfIndex(worst[0]) };
  }

  if (cards.includes('double')) {
    const empties = game.board.filter((cell) => cell === 'empty').length;
    const splits = getPowerLegalMoves(state).filter((m) => distance(m.from, m.to) === 1);
    const split = bestGain(game.board, splits, me, rng);
    if ((split && split.gain >= POWER_CONFIG.doubleMinGain) || empties <= POWER_CONFIG.doubleEndgameEmpties) {
      return { card: 'double' };
    }
  }
  return null;
}

/**
 * Chooses the extra split granted by Double: the one that converts the most pieces.
 * @param state - State with `extraSplitDue` set.
 * @param rng - Random source for ties.
 * @returns A legal split.
 * @throws If no extra split is available.
 */
export function chooseExtraSplit(state: PowerCardsState, rng: Rng): Move {
  const best = bestGain(state.game.board, getPowerLegalMoves(state), state.game.current, rng);
  if (!best) throw new Error('No extra split available');
  return best.move;
}
