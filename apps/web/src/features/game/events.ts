import type { Card, Coord, Match, Move, Player } from '@splitz/shared';

/** Something worth telling the player about, found by comparing the match before and after an action. */
export type GameEvent =
  | { readonly type: 'pass'; readonly player: Player }
  | { readonly type: 'floor-warning' }
  | { readonly type: 'floor-shift'; readonly collapsed: Coord | null; readonly opened: Coord | null }
  | { readonly type: 'card'; readonly player: Player; readonly card: Card }
  | {
      readonly type: 'reveal';
      readonly moves: Readonly<Record<Player, Move | null>>;
      readonly collision: Coord | null;
    };

/** Which event is shown first when one action causes several. Lower comes first. */
const PRIORITY: Readonly<Record<GameEvent['type'], number>> = {
  pass: 0,
  'floor-shift': 1,
  reveal: 2,
  card: 3,
  'floor-warning': 4,
};

/**
 * Finds what changed between two matches that the player should be told about: a pass, a floor
 * shift or warning, a card, or a Secret Moves reveal. It only reads engine fields; no rule is decided here.
 * @param prev - The match before the action.
 * @param next - The match after the action.
 * @returns The events, most important first.
 */
export function diffEvents(prev: Match, next: Match): GameEvent[] {
  const events: GameEvent[] = [];
  if (prev.modifier !== next.modifier) return events;

  if (next.modifier === 'secret-moves' && prev.modifier === 'secret-moves') {
    const round = next.state.lastRound;
    if (next.state.round > prev.state.round && round) {
      events.push({ type: 'reveal', moves: round.moves, collision: round.collision });
    }
  } else if ((next.modifier === 'fog' && prev.modifier === 'fog') || (next.modifier === 'none' && prev.modifier === 'none')) {
    if (next.state.passedPlayer && next.state.turn !== prev.state.turn) {
      events.push({ type: 'pass', player: next.state.passedPlayer });
    }
  } else if (next.modifier === 'shifting-floor' && prev.modifier === 'shifting-floor') {
    const game = next.state.game;
    if (game.passedPlayer && game.turn !== prev.state.game.turn) events.push({ type: 'pass', player: game.passedPlayer });
    const shift = next.state.lastShift;
    if (shift && game.turn !== prev.state.game.turn) {
      events.push({ type: 'floor-shift', collapsed: shift.collapsed, opened: shift.opened });
    }
    if (next.state.marks && !prev.state.marks) events.push({ type: 'floor-warning' });
  } else if (next.modifier === 'power-cards' && prev.modifier === 'power-cards') {
    const game = next.state.game;
    if (game.passedPlayer && game.turn !== prev.state.game.turn) events.push({ type: 'pass', player: game.passedPlayer });
    const card = next.state.lastCard;
    if (card && card !== prev.state.lastCard) events.push({ type: 'card', player: card.player, card: card.play.card });
  }
  return events.sort((a, b) => PRIORITY[a.type] - PRIORITY[b.type]);
}

/**
 * Chooses the one event to show as a notice.
 * @param events - Events from {@link diffEvents}.
 * @returns The most important event, or null when there are none.
 */
export function pickNotice(events: readonly GameEvent[]): GameEvent | null {
  return events[0] ?? null;
}
