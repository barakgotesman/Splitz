import { canBlock, indexOf, legalMoves } from '@splitz/shared';
import type { Action, Cell, Coord, Match, Move, Player } from '@splitz/shared';

/** What the player is in the middle of doing. Lives in the UI only; the engine never sees it. */
export interface Interaction {
  /** The own piece chosen to move, or null. */
  readonly selected: Coord | null;
  /** A card waiting for its target square (Shield: own piece, Block: empty square), or null. */
  readonly cardMode: 'shield' | 'block' | null;
  /** Secret Moves: the move picked but not yet locked in. */
  readonly choice: Move | null;
}

/** Nothing selected, nothing armed. */
export const IDLE: Interaction = { selected: null, cardMode: null, choice: null };

/** What a tap did: the next interaction state, and possibly an action to play. */
export interface TapResult {
  readonly interaction: Interaction;
  readonly action: Action | null;
}

/**
 * Compares two squares.
 * @param a - First square, or null.
 * @param b - Second square, or null.
 * @returns True when both are the same square.
 */
export function sameCoord(a: Coord | null, b: Coord | null): boolean {
  return a !== null && b !== null && a.row === b.row && a.col === b.col;
}

/**
 * Reads the full board of a match, for a seat's own questions ("is this square mine") and for the
 * final score once the match is over. Never use it to draw a player's screen: that uses their view.
 * @param match - Any match.
 * @returns The row-major cells.
 */
export function boardOf(match: Match): readonly Cell[] {
  switch (match.modifier) {
    case 'secret-moves':
    case 'fog':
    case 'none':
      return match.state.board;
    case 'shifting-floor':
    case 'power-cards':
      return match.state.game.board;
  }
}

/**
 * Finds the legal move between two squares.
 * @param moves - The seat's legal moves.
 * @param from - Origin.
 * @param to - Destination.
 * @returns The move, or null when that move is not legal.
 */
export function findMove(moves: readonly Move[], from: Coord, to: Coord): Move | null {
  return moves.find((m) => sameCoord(m.from, from) && sameCoord(m.to, to)) ?? null;
}

/**
 * Turns one tap on a square into the next interaction state and, when it completes a choice, an action.
 * It only asks the engine what is legal; it never decides legality itself.
 * - Tap an own piece that can move: select it. Tap it again: deselect.
 * - With a piece selected, tap a legal destination: play the move (Secret Moves: remember it until locked in).
 * - With a card armed (Shield/Block), tap a valid target: play the card.
 * @param match - The current match.
 * @param seat - The seat that is tapping.
 * @param interaction - The current interaction.
 * @param at - The tapped square.
 * @returns The next interaction and the action to play, if any.
 */
export function resolveTap(match: Match, seat: Player, interaction: Interaction, at: Coord): TapResult {
  const moves = legalMoves(match, seat);
  const board = boardOf(match);
  const mine = board[indexOf(at)] === seat;

  if (interaction.cardMode && match.modifier === 'power-cards') {
    const valid = interaction.cardMode === 'shield' ? mine : canBlock(match.state, at);
    if (!valid) return { interaction, action: null };
    return { interaction: IDLE, action: { type: 'card', play: { card: interaction.cardMode, at } } };
  }

  if (moves.length === 0) return { interaction, action: null };

  if (interaction.selected) {
    const move = findMove(moves, interaction.selected, at);
    if (move) {
      if (match.modifier === 'secret-moves') return { interaction: { ...interaction, choice: move }, action: null };
      return { interaction: IDLE, action: { type: 'move', move } };
    }
    if (sameCoord(interaction.selected, at)) return { interaction: IDLE, action: null };
  }

  if (mine && moves.some((m) => sameCoord(m.from, at))) {
    return { interaction: { selected: at, cardMode: null, choice: null }, action: null };
  }
  return { interaction: IDLE, action: null };
}

/**
 * Lists the moves that start at the selected piece.
 * @param moves - The seat's legal moves.
 * @param selected - The selected piece, or null.
 * @returns The moves from that piece; empty when nothing is selected.
 */
export function movesFrom(moves: readonly Move[], selected: Coord | null): Move[] {
  return selected ? moves.filter((m) => sameCoord(m.from, selected)) : [];
}
