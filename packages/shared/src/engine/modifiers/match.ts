import type { Difficulty } from '../ai';
import { chooseMove } from '../ai';
import type { Rng } from '../rng';
import { applyMove, getLegalMoves } from '../rules';
import type { BoardId, GameState, Move, Outcome, Player } from '../types';
import { fogView } from './fog';
import type { FogView } from './fog';
import { chooseFogMove } from './fogAi';
import { applyExtraSplit, applyPowerMove, createPowerState, getPowerLegalMoves, playCard } from './powerCards';
import type { CardPlay, PowerCardsState } from './powerCards';
import { chooseCardPlay, chooseExtraSplit } from './powerCardsAi';
import { createSecretMovesState, getSecretLegalMoves, submitMove, submittedPlayers } from './secretMoves';
import type { RoundResult, SecretMovesState, Submission } from './secretMoves';
import { chooseSecretMove } from './secretMovesAi';
import { applyFloorMove, createFloorState } from './shiftingFloor';
import type { ShiftingFloorState } from './shiftingFloor';
import { createInitialState } from '../rules';

/** The match's rule set: one of the four special rules, or `none` for the regular game. */
export type ModifierId = 'none' | 'secret-moves' | 'shifting-floor' | 'power-cards' | 'fog';

/** Every choice setup offers, in display order. `none` is the regular game with no special rule. */
export const MODIFIER_IDS: readonly ModifierId[] = ['none', 'secret-moves', 'shifting-floor', 'power-cards', 'fog'];

/** The four special rules. "Random" picks only from these, never the regular game. */
export const SPECIAL_MODIFIER_IDS: readonly ModifierId[] = MODIFIER_IDS.filter((id) => id !== 'none');

/** A running match of any modifier. Immutable; every function returns a new one. */
export type Match =
  | { readonly modifier: 'none'; readonly state: GameState }
  | { readonly modifier: 'secret-moves'; readonly state: SecretMovesState }
  | { readonly modifier: 'shifting-floor'; readonly state: ShiftingFloorState }
  | { readonly modifier: 'power-cards'; readonly state: PowerCardsState }
  | { readonly modifier: 'fog'; readonly state: GameState };

/** One thing a player can do: move, play a card (Power Cards), or pass (Secret Moves, no legal move). */
export type Action =
  | { readonly type: 'move'; readonly move: Move }
  | { readonly type: 'card'; readonly play: CardPlay }
  | { readonly type: 'pass' };

/** What a viewer may see of a Secret Moves match. The opponent's pending choice is never included. */
export interface SecretMovesView {
  readonly modifier: 'secret-moves';
  readonly viewer: Player;
  readonly board: SecretMovesState['board'];
  readonly round: number;
  /** Who has chosen, without what they chose. */
  readonly submitted: readonly Player[];
  /** The viewer's own pending choice. */
  readonly ownSubmission: Submission | null;
  /** The previous round, public once revealed. */
  readonly lastRound: RoundResult | null;
  readonly outcome: Outcome | null;
}

/**
 * What one player may see of a match; this is what a server sends to that player's client.
 * Floor and Power Cards are fully public; Secret Moves and Fog hide information.
 */
export type MatchView =
  | SecretMovesView
  | { readonly modifier: 'none'; readonly viewer: Player; readonly state: GameState }
  | { readonly modifier: 'shifting-floor'; readonly viewer: Player; readonly state: ShiftingFloorState }
  | { readonly modifier: 'power-cards'; readonly viewer: Player; readonly state: PowerCardsState }
  | { readonly modifier: 'fog'; readonly viewer: Player; readonly view: FogView };

/**
 * Creates a match.
 * @param modifier - The match's modifier.
 * @param boardId - Layout to play on.
 * @returns A new match with player 1 to move (or both to choose, for Secret Moves).
 */
export function createMatch(modifier: ModifierId, boardId: BoardId): Match {
  switch (modifier) {
    case 'secret-moves':
      return { modifier, state: createSecretMovesState(boardId) };
    case 'shifting-floor':
      return { modifier, state: createFloorState(boardId) };
    case 'power-cards':
      return { modifier, state: createPowerState(boardId) };
    case 'none':
    case 'fog':
      return { modifier, state: createInitialState(boardId) };
  }
}

/**
 * Gets the result of a finished match.
 * @param match - Any match.
 * @returns The outcome, or null while it is still being played.
 */
export function matchOutcome(match: Match): Outcome | null {
  switch (match.modifier) {
    case 'secret-moves':
    case 'none':
    case 'fog':
      return match.state.outcome;
    case 'shifting-floor':
    case 'power-cards':
      return match.state.game.outcome;
  }
}

/**
 * Lists who must act now: both players who have not chosen yet in Secret Moves,
 * otherwise only the player to move.
 * @param match - Any match.
 * @returns The seats that may act; empty once the match is over.
 */
export function actingPlayers(match: Match): Player[] {
  if (matchOutcome(match)) return [];
  if (match.modifier === 'secret-moves') {
    return (['p1', 'p2'] as const).filter((p) => match.state.pending[p] === null);
  }
  return [match.modifier === 'fog' || match.modifier === 'none' ? match.state.current : match.state.game.current];
}

/**
 * Lists a player's legal moves right now.
 * @param match - Any match.
 * @param player - Seat to list for.
 * @returns Legal moves; empty when it is not that player's turn to move.
 */
export function legalMoves(match: Match, player: Player): Move[] {
  if (!actingPlayers(match).includes(player)) return [];
  switch (match.modifier) {
    case 'secret-moves':
      return getSecretLegalMoves(match.state, player);
    case 'shifting-floor':
      return getLegalMoves(match.state.game);
    case 'power-cards':
      return getPowerLegalMoves(match.state);
    case 'none':
    case 'fog':
      return getLegalMoves(match.state);
  }
}

/**
 * Applies one player's action.
 * @param match - Current match; not mutated.
 * @param player - Who is acting.
 * @param action - What they do.
 * @param rng - Random source (used by Shifting Floor to choose the marked squares).
 * @returns The new match.
 * @throws If it is not that player's turn, or the action is illegal for this modifier.
 */
export function play(match: Match, player: Player, action: Action, rng: Rng): Match {
  if (!actingPlayers(match).includes(player)) throw new Error('Not your turn');
  switch (match.modifier) {
    case 'secret-moves': {
      if (action.type === 'card') throw new Error('No cards in this modifier');
      const choice = action.type === 'pass' ? 'none' : action.move;
      return { modifier: match.modifier, state: submitMove(match.state, player, choice) };
    }
    case 'shifting-floor': {
      if (action.type !== 'move') throw new Error('Only moves in this modifier');
      return { modifier: match.modifier, state: applyFloorMove(match.state, action.move, rng) };
    }
    case 'none':
    case 'fog': {
      if (action.type !== 'move') throw new Error('Only moves in this modifier');
      return { modifier: match.modifier, state: applyMove(match.state, action.move) };
    }
    case 'power-cards': {
      if (action.type === 'pass') throw new Error('Cannot pass');
      if (action.type === 'card') return { modifier: match.modifier, state: playCard(match.state, action.play) };
      const next = match.state.extraSplitDue
        ? applyExtraSplit(match.state, action.move)
        : applyPowerMove(match.state, action.move);
      return { modifier: match.modifier, state: next };
    }
  }
}

/**
 * Builds what one player may see. The server sends this, never the match itself.
 * @param match - Any match.
 * @param viewer - The player the view is for.
 * @returns The view; for Secret Moves without the opponent's pending choice, for Fog with hidden squares.
 */
export function viewFor(match: Match, viewer: Player): MatchView {
  switch (match.modifier) {
    case 'secret-moves': {
      const { state } = match;
      return {
        modifier: match.modifier,
        viewer,
        board: state.board,
        round: state.round,
        submitted: submittedPlayers(state),
        ownSubmission: state.pending[viewer],
        lastRound: state.lastRound,
        outcome: state.outcome,
      };
    }
    case 'none':
      return { modifier: match.modifier, viewer, state: match.state };
    case 'fog':
      return { modifier: match.modifier, viewer, view: fogView(match.state, viewer) };
    case 'shifting-floor':
    case 'power-cards':
      return { modifier: match.modifier, viewer, state: match.state } as MatchView;
  }
}

/**
 * Chooses the computer's next action for a seat. The AI uses only what a human in that
 * seat could see (Fog view, or the shared Secret Moves board), never hidden information.
 * One call returns one action: in Power Cards it may be a card first, and the caller then
 * calls again for the move (and for the extra split after Double). Loop while
 * {@link actingPlayers} includes the seat.
 * @param match - Any match.
 * @param player - The computer's seat; must be acting.
 * @param difficulty - Strength to play at.
 * @param rng - Random source.
 * @param now - Clock in milliseconds, injectable for tests.
 * @returns The next action.
 * @throws If the seat is not acting or has no legal move where one is required.
 */
export function aiTurn(
  match: Match,
  player: Player,
  difficulty: Difficulty,
  rng: Rng,
  now: () => number = Date.now,
): Action {
  if (!actingPlayers(match).includes(player)) throw new Error('Not your turn');
  switch (match.modifier) {
    case 'secret-moves': {
      const { state } = match;
      const move = chooseSecretMove(state.board, player, state.movesSinceSplit, difficulty, rng);
      return move ? { type: 'move', move } : { type: 'pass' };
    }
    case 'fog':
      return { type: 'move', move: chooseFogMove(fogView(match.state, player), difficulty, rng, now) };
    case 'none':
      return { type: 'move', move: chooseMove(match.state, difficulty, rng, now) };
    case 'shifting-floor':
      // The search does not look ahead to future floor shifts; it plays the current position.
      return { type: 'move', move: chooseMove(match.state.game, difficulty, rng, now) };
    case 'power-cards': {
      const { state } = match;
      if (state.extraSplitDue) return { type: 'move', move: chooseExtraSplit(state, rng) };
      const card = chooseCardPlay(state, difficulty, rng);
      if (card) return { type: 'card', play: card };
      return { type: 'move', move: chooseMove(state.game, difficulty, rng, now) };
    }
  }
}
