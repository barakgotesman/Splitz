import { describe, expect, it } from 'vitest';
import { BOARD_IDS } from '../boards';
import { createRng } from '../rng';
import { indexOf } from '../rules';
import { actingPlayers, aiTurn, createMatch, legalMoves, MODIFIER_IDS, SPECIAL_MODIFIER_IDS, matchOutcome, play, viewFor } from './match';
import type { Match, ModifierId } from './match';
import type { Move, Player } from '../types';

/**
 * Gets a player's first legal move.
 * @param match - Any match.
 * @param player - Seat to move.
 * @returns A legal move.
 * @throws If there is none.
 */
function firstMove(match: Match, player: Player): Move {
  const [move] = legalMoves(match, player);
  if (!move) throw new Error('No legal move');
  return move;
}

/**
 * Plays a whole match with the AI on both seats through the adapter only.
 * @param modifier - Modifier to play.
 * @param boardId - Layout.
 * @param seed - Seed for every random choice.
 * @returns The finished match.
 */
function playOut(modifier: ModifierId, boardId: (typeof BOARD_IDS)[number], seed: number): Match {
  const rng = createRng(seed);
  let match = createMatch(modifier, boardId);
  let guard = 0;
  while (!matchOutcome(match) && guard++ < 4000) {
    const [player] = actingPlayers(match);
    if (!player) break;
    match = play(match, player, aiTurn(match, player, 'easy', rng), rng);
  }
  return match;
}

describe('match adapter', () => {
  it('creates every modifier with someone to act', () => {
    for (const modifier of MODIFIER_IDS) {
      const match = createMatch(modifier, 'open-floor');
      expect(matchOutcome(match)).toBeNull();
      expect(actingPlayers(match).length).toBeGreaterThan(0);
    }
    expect(actingPlayers(createMatch('secret-moves', 'gates'))).toEqual(['p1', 'p2']);
    expect(actingPlayers(createMatch('fog', 'gates'))).toEqual(['p1']);
  });

  it('plays full AI matches to a finish for every modifier on every board', () => {
    for (const modifier of MODIFIER_IDS) {
      for (const id of BOARD_IDS) {
        expect(matchOutcome(playOut(modifier, id, 5)), `${modifier} on ${id}`).not.toBeNull();
      }
    }
  });

  it('is deterministic for a seed', () => {
    for (const modifier of MODIFIER_IDS) {
      expect(playOut(modifier, 'gates', 9)).toEqual(playOut(modifier, 'gates', 9));
    }
  });

  it('rejects out-of-turn play and actions the modifier does not have', () => {
    const rng = createRng(1);
    const fog = createMatch('fog', 'open-floor');
    const move = firstMove(fog, 'p1');
    expect(() => play(fog, 'p2', { type: 'move', move }, rng)).toThrow();
    expect(() => play(fog, 'p1', { type: 'pass' }, rng)).toThrow();
    expect(() => play(fog, 'p1', { type: 'card', play: { card: 'double' } }, rng)).toThrow();
    const secret = createMatch('secret-moves', 'open-floor');
    expect(() => play(secret, 'p1', { type: 'card', play: { card: 'double' } }, rng)).toThrow();
  });

  it('lists legal moves only for players who may act', () => {
    const fog = createMatch('fog', 'open-floor');
    expect(legalMoves(fog, 'p1').length).toBeGreaterThan(0);
    expect(legalMoves(fog, 'p2')).toEqual([]);
    const secret = createMatch('secret-moves', 'open-floor');
    expect(legalMoves(secret, 'p2').length).toBeGreaterThan(0);
  });

  it('power cards: a card action keeps the same player acting, then the move ends the turn', () => {
    const rng = createRng(1);
    let match = createMatch('power-cards', 'open-floor');
    match = play(match, 'p1', { type: 'card', play: { card: 'double' } }, rng);
    expect(actingPlayers(match)).toEqual(['p1']);
    const move = firstMove(match, 'p1');
    match = play(match, 'p1', { type: 'move', move }, rng);
    expect(actingPlayers(match)).toEqual(['p1']); // the extra split is due
    match = play(match, 'p1', { type: 'move', move: firstMove(match, 'p1') }, rng);
    expect(actingPlayers(match)).toEqual(['p2']);
  });
});

describe('views never leak hidden information', () => {
  it('secret moves: the opponent pending choice is absent from their view', () => {
    const rng = createRng(1);
    let match = createMatch('secret-moves', 'open-floor');
    const move = firstMove(match, 'p1');
    match = play(match, 'p1', { type: 'move', move }, rng);
    const theirs = viewFor(match, 'p2');
    const mine = viewFor(match, 'p1');
    if (theirs.modifier !== 'secret-moves' || mine.modifier !== 'secret-moves') throw new Error('wrong view');
    expect(theirs.submitted).toEqual(['p1']);
    expect(theirs.ownSubmission).toBeNull();
    expect(JSON.stringify(theirs)).not.toContain('pending');
    expect(mine.ownSubmission).toEqual(move);
  });

  it('fog: an out-of-range enemy piece does not appear in the view', () => {
    const match = createMatch('fog', 'open-floor');
    const view = viewFor(match, 'p1');
    if (view.modifier !== 'fog') throw new Error('wrong view');
    expect(view.view.board[indexOf({ row: 6, col: 0 })]).toBe('hidden');
    expect(view.view.board[indexOf({ row: 0, col: 6 })]).toBe('hidden');
  });
});

describe('regular game (no special rule)', () => {
  it('plays like the base rules and random never picks it', () => {
    expect(MODIFIER_IDS[0]).toBe('none');
    expect(SPECIAL_MODIFIER_IDS).not.toContain('none');
    expect(SPECIAL_MODIFIER_IDS).toHaveLength(4);
    const match = createMatch('none', 'open-floor');
    const view = viewFor(match, 'p2');
    expect(view.modifier).toBe('none');
    expect(actingPlayers(match)).toEqual(['p1']);
    expect(legalMoves(match, 'p2')).toEqual([]);
  });
});
