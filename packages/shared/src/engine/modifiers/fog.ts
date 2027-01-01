import { BOARD_SIZE } from '../../config';
import type { Cell, GameState, Outcome, Player } from '../types';

/** What a player can know about a square: its content, or nothing. */
export type FogCell = Cell | 'hidden';

/** How far from one of your own pieces you can see. */
export const FOG_VISION = 2;

/**
 * Everything one player is allowed to know. This, and only this, may be sent to that
 * player's client: hidden squares carry no content, and no piece counts are included.
 */
export interface FogView {
  /** Whose view this is. */
  readonly viewer: Player;
  /** Row-major cells; `hidden` outside the viewer's sight. Fully revealed once the match is over. */
  readonly board: readonly FogCell[];
  /** Player to move. */
  readonly current: Player;
  /** Moves made so far. */
  readonly turn: number;
  /** Set when that player had no legal move and was skipped. */
  readonly passedPlayer: Player | null;
  /** Present once the match is over. */
  readonly outcome: Outcome | null;
}

/**
 * Finds the squares a player can see: within distance 2 of any of their pieces.
 * Walls are always visible and handled by the caller.
 * @param board - The true board.
 * @param viewer - Player looking.
 * @returns Set of visible row-major indexes.
 */
export function visibleIndexes(board: readonly Cell[], viewer: Player): Set<number> {
  const seen = new Set<number>();
  board.forEach((cell, index) => {
    if (cell !== viewer) return;
    const row = Math.floor(index / BOARD_SIZE);
    const col = index % BOARD_SIZE;
    for (let dr = -FOG_VISION; dr <= FOG_VISION; dr++) {
      for (let dc = -FOG_VISION; dc <= FOG_VISION; dc++) {
        const r = row + dr;
        const c = col + dc;
        if (r >= 0 && r < BOARD_SIZE && c >= 0 && c < BOARD_SIZE) seen.add(r * BOARD_SIZE + c);
      }
    }
  });
  return seen;
}

/**
 * Builds what a player may see of the match. Call this on the server for every client;
 * never rely on hiding squares in the UI.
 * @param state - The true match state.
 * @param viewer - Player to build the view for.
 * @returns The fogged view; the whole board once the match is over.
 */
export function fogView(state: GameState, viewer: Player): FogView {
  const visible = visibleIndexes(state.board, viewer);
  const board: FogCell[] = state.board.map((cell, index) =>
    state.outcome || cell === 'wall' || visible.has(index) ? cell : 'hidden',
  );
  return { viewer, board, current: state.current, turn: state.turn, passedPlayer: state.passedPlayer, outcome: state.outcome };
}

/**
 * Rebuilds a playable state from a view by treating hidden squares as empty. Used by the
 * AI so it plans only from what a human would see. Any move from the viewer's pieces to a
 * visible empty square is also legal on the true board.
 * @param view - A player's view.
 * @returns A state the shared engine can search.
 */
export function stateFromView(view: FogView): GameState {
  return {
    board: view.board.map((cell): Cell => (cell === 'hidden' ? 'empty' : cell)),
    current: view.current,
    turn: view.turn,
    movesSinceSplit: 0,
    passedPlayer: view.passedPlayer,
    outcome: view.outcome,
  };
}
