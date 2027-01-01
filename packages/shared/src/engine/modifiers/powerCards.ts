import { boardAfterMove, createInitialState, distance, inBounds, indexOf, legalMovesOn, resolveTurn } from '../rules';
import type { BoardId, Cell, Coord, GameState, Move, Player } from '../types';

/** The three cards each player gets once per match. */
export type Card = 'shield' | 'block' | 'double';

/** All cards, in the order the UI should list them. */
export const CARDS: readonly Card[] = ['shield', 'block', 'double'];

/** A card being played, with its target where it needs one. */
export type CardPlay =
  | { readonly card: 'shield'; readonly at: Coord }
  | { readonly card: 'block'; readonly at: Coord }
  | { readonly card: 'double' };

/** A piece that cannot be converted until the opponent's next turn is over. */
export interface Shield {
  readonly owner: Player;
  readonly at: Coord;
}

/** Match state for Power Cards: a normal match plus cards, shield and turn phase. */
export interface PowerCardsState {
  /** The underlying match. During an extra split its board is already updated and the turn not yet counted. */
  readonly game: GameState;
  /** Which cards each player still holds (true = available). */
  readonly cards: Readonly<Record<Player, Readonly<Record<Card, boolean>>>>;
  /** The active shield, if any. Public to both players. */
  readonly shield: Shield | null;
  /** At most one card per turn. */
  readonly cardPlayedThisTurn: boolean;
  /** Double was played: an extra split follows this turn's move. */
  readonly doubleActive: boolean;
  /** The move is done and the current player must now make the extra split. */
  readonly extraSplitDue: boolean;
  /** The last card played, for the UI to announce. */
  readonly lastCard: { readonly player: Player; readonly play: CardPlay } | null;
}

/**
 * Tells whether two squares are the same.
 * @param a - First square.
 * @param b - Second square.
 * @returns True when row and column match.
 */
function sameSquare(a: Coord, b: Coord): boolean {
  return a.row === b.row && a.col === b.col;
}

/**
 * Creates the starting state of a Power Cards match.
 * @param boardId - Layout to play on.
 * @returns State where both players hold all three cards.
 */
export function createPowerState(boardId: BoardId): PowerCardsState {
  const full = { shield: true, block: true, double: true };
  return {
    game: createInitialState(boardId),
    cards: { p1: full, p2: full },
    shield: null,
    cardPlayedThisTurn: false,
    doubleActive: false,
    extraSplitDue: false,
    lastCard: null,
  };
}

/**
 * Lists the cards a player still holds.
 * @param state - Current state.
 * @param player - Seat to list for.
 * @returns Available cards.
 */
export function availableCards(state: PowerCardsState, player: Player): Card[] {
  return CARDS.filter((card) => state.cards[player][card]);
}

/**
 * Tells whether the current player could wall a square and still have a move.
 * Blocking must not leave the player stuck, because the card does not end the turn.
 * @param state - Current state.
 * @param at - Square to wall.
 * @returns True when the square is empty and a legal move remains afterwards.
 */
export function canBlock(state: PowerCardsState, at: Coord): boolean {
  const { board, current } = state.game;
  if (!inBounds(at) || board[indexOf(at)] !== 'empty') return false;
  const walled = [...board];
  walled[indexOf(at)] = 'wall';
  return legalMovesOn(walled, current).length > 0;
}

/**
 * Board indexes the moving player may not convert right now.
 * @param state - Current state.
 * @returns A set holding the shielded square when it belongs to the opponent of the mover.
 */
function protectedSquares(state: PowerCardsState): ReadonlySet<number> {
  const { shield, game } = state;
  return shield && shield.owner !== game.current ? new Set([indexOf(shield.at)]) : new Set();
}

/**
 * Plays a card before the move. Shield and Block do not end the turn; Double arms the
 * extra split that follows the move.
 * @param state - Current state; not mutated.
 * @param play - Card and target.
 * @returns The updated state, still the same player's turn.
 * @throws If the match is over, a card was already played this turn, the card is spent,
 * or the target is invalid.
 */
export function playCard(state: PowerCardsState, play: CardPlay): PowerCardsState {
  const { game } = state;
  const me = game.current;
  if (game.outcome) throw new Error('Match is over');
  if (state.extraSplitDue) throw new Error('Finish the extra split first');
  if (state.cardPlayedThisTurn) throw new Error('Only one card per turn');
  if (!state.cards[me][play.card]) throw new Error('Card already used');

  const cards = { ...state.cards, [me]: { ...state.cards[me], [play.card]: false } };
  const next = { ...state, cards, cardPlayedThisTurn: true, lastCard: { player: me, play } };

  if (play.card === 'double') return { ...next, doubleActive: true };
  if (play.card === 'shield') {
    if (!inBounds(play.at) || game.board[indexOf(play.at)] !== me) throw new Error('Shield needs your own piece');
    return { ...next, shield: { owner: me, at: play.at } };
  }
  if (!canBlock(state, play.at)) throw new Error('Cannot block that square');
  const board = [...game.board];
  board[indexOf(play.at)] = 'wall';
  return { ...next, game: { ...game, board } };
}

/**
 * Ends the turn: resolves who moves next and resets the per-turn flags. A shield lasts
 * through the opponent's next turn, so it is dropped once that turn is done.
 * @param state - State before the turn ends.
 * @param board - Board after the turn's moves.
 * @param movesSinceSplit - Consecutive turns without a split.
 * @param shield - Shield to carry over.
 * @returns The state for the next turn.
 */
function finishTurn(
  state: PowerCardsState,
  board: readonly Cell[],
  movesSinceSplit: number,
  shield: Shield | null,
): PowerCardsState {
  const mover = state.game.current;
  return {
    ...state,
    game: resolveTurn(board, mover, state.game.turn + 1, movesSinceSplit),
    shield: shield && shield.owner === mover ? shield : null,
    cardPlayedThisTurn: false,
    doubleActive: false,
    extraSplitDue: false,
  };
}

/**
 * Lists the moves the current player may make now: any move, or only splits during an
 * extra split.
 * @param state - Current state.
 * @returns Legal moves.
 */
export function getPowerLegalMoves(state: PowerCardsState): Move[] {
  if (state.game.outcome) return [];
  const moves = legalMovesOn(state.game.board, state.game.current);
  return state.extraSplitDue ? moves.filter((m) => distance(m.from, m.to) === 1) : moves;
}

/**
 * Plays the turn's main move. With Double armed, an extra split follows if one is possible.
 * @param state - Current state; not mutated.
 * @param move - Move to play.
 * @returns The new state: the next turn, or the same turn awaiting the extra split.
 * @throws If the move is illegal or an extra split is due.
 */
export function applyPowerMove(state: PowerCardsState, move: Move): PowerCardsState {
  if (state.extraSplitDue) throw new Error('Extra split is due');
  const { game } = state;
  const { board, kind } = boardAfterMove(game, move, protectedSquares(state));
  // A shielded piece that jumps away takes its shield with it.
  const shield =
    state.shield && state.shield.owner === game.current && kind === 'jump' && sameSquare(move.from, state.shield.at)
      ? null
      : state.shield;
  const since = kind === 'split' ? 0 : game.movesSinceSplit + 1;

  const extraPossible =
    state.doubleActive && legalMovesOn(board, game.current).some((m) => distance(m.from, m.to) === 1);
  if (extraPossible) {
    return { ...state, shield, game: { ...game, board, movesSinceSplit: since }, doubleActive: false, extraSplitDue: true };
  }
  return finishTurn({ ...state, shield }, board, since, shield);
}

/**
 * Plays the extra split granted by Double.
 * @param state - State with `extraSplitDue` set.
 * @param move - A split (distance 1).
 * @returns The state for the next turn.
 * @throws If no extra split is due or the move is not a legal split.
 */
export function applyExtraSplit(state: PowerCardsState, move: Move): PowerCardsState {
  if (!state.extraSplitDue) throw new Error('No extra split due');
  if (distance(move.from, move.to) !== 1) throw new Error('Extra move must be a split');
  const { board } = boardAfterMove(state.game, move, protectedSquares(state));
  return finishTurn(state, board, 0, state.shield);
}
