import { createMatch } from '@splitz/shared';
import type { Cell, Match } from '@splitz/shared';
import { describe, expect, it } from 'vitest';
import { IDLE } from './interaction';
import { cardPressCues, matchStartCues, outcomeCues, soleHumanSeat, tapCues, transitionCues } from './soundCues';

/** A match without modifier. */
type PlainMatch = Extract<Match, { modifier: 'none' }>;

/**
 * Creates a fresh match without modifier.
 * @returns The match.
 */
function plain(): PlainMatch {
  const match = createMatch('none', 'open-floor');
  if (match.modifier !== 'none') throw new Error('plain match expected');
  return match;
}

/**
 * Builds a plain match whose board has some cells changed.
 * @param match - The base match.
 * @param edits - Index to new value.
 * @returns The new match.
 */
function edit(match: PlainMatch, edits: Readonly<Record<number, Cell>>): PlainMatch {
  const board = match.state.board.map((cell, i) => edits[i] ?? cell);
  return { ...match, state: { ...match.state, board } };
}

/**
 * Lists the ids of cues.
 * @param cues - The cues.
 * @returns Their ids.
 */
function ids(cues: readonly { id: string }[]): string[] {
  return cues.map((cue) => cue.id);
}

const base = plain();

describe('transitionCues', () => {
  it('a split makes the split sound only', () => {
    expect(ids(transitionCues(base, edit(base, { 1: 'p1' }), null))).toEqual(['move_split']);
  });

  it('a jump (a piece leaves its square) makes the jump sound', () => {
    expect(ids(transitionCues(base, edit(base, { 0: 'empty', 2: 'p1' }), null))).toEqual(['move_jump']);
  });

  it('converting one or two pieces adds one convert sound after the move', () => {
    const cues = transitionCues(base, edit(base, { 1: 'p1', 6: 'p1' }), null);
    expect(ids(cues)).toEqual(['move_split', 'convert']);
    expect(cues[1]?.delayMs).toBeGreaterThan(0);
  });

  it('converting three or more adds a louder, higher second layer', () => {
    const prev = edit(base, { 2: 'p2', 3: 'p2', 4: 'p2' });
    const many = transitionCues(prev, edit(prev, { 1: 'p1', 2: 'p1', 3: 'p1', 4: 'p1' }), null);
    expect(ids(many)).toEqual(['move_split', 'convert', 'convert']);
    expect(many[2]?.cents).toBeGreaterThan(0);
    expect(many[2]?.delayMs ?? 0).toBeGreaterThan(many[1]?.delayMs ?? 0);
  });

  it('a new wall makes the wall sound', () => {
    expect(ids(transitionCues(base, edit(base, { 10: 'wall' }), null))).toContain('wall_appear');
  });

  it('says "your turn" after the move when the turn comes back to the viewer', () => {
    const toP2: PlainMatch = { ...base, state: { ...base.state, current: 'p2' } };
    const back = transitionCues(toP2, edit(base, { 1: 'p2' }), 'p1');
    expect(ids(back)).toEqual(['move_split', 'your_turn']);
    expect((back[1]?.delayMs ?? 0)).toBeGreaterThan(0);
    // Same-device games never say it.
    expect(ids(transitionCues(toP2, edit(base, { 1: 'p2' }), null))).toEqual(['move_split']);
    // Nor when the viewer just moved.
    expect(ids(transitionCues(base, edit(toP2, { 1: 'p1' }), 'p1'))).toEqual(['move_split']);
  });

  it('a pass makes the pass sound', () => {
    const next: PlainMatch = { ...base, state: { ...base.state, turn: base.state.turn + 1, passedPlayer: 'p2' } };
    expect(ids(transitionCues(base, next, null))).toEqual(['pass_turn']);
  });

  it('Shifting Floor: warning and shift have their own sounds and the collapse is not a separate wall sound', () => {
    const floor = createMatch('shifting-floor', 'open-floor');
    if (floor.modifier !== 'shifting-floor') throw new Error('modifier');
    const warned = { ...floor, state: { ...floor.state, marks: { collapse: { row: 3, col: 3 }, open: null } } };
    expect(ids(transitionCues(floor, warned as Match, null))).toEqual(['floor_warning']);
    const shifted = {
      ...floor,
      state: {
        ...floor.state,
        game: { ...floor.state.game, turn: floor.state.game.turn + 1, board: floor.state.game.board.map((c, i) => (i === 24 ? 'wall' : c)) },
        lastShift: { collapsed: { row: 3, col: 3 }, opened: null },
      },
    };
    expect(ids(transitionCues(floor, shifted as Match, null))).toEqual(['floor_shift']);
  });

  it('Power Cards: each card has its sound, and Block adds the wall after it', () => {
    const cards = createMatch('power-cards', 'open-floor');
    if (cards.modifier !== 'power-cards') throw new Error('modifier');
    /**
     * Builds the match after a card was played.
     * @param card - The card.
     * @returns The match.
     */
    const played = (card: 'shield' | 'block' | 'double'): Match =>
      ({ ...cards, state: { ...cards.state, lastCard: { player: 'p1', play: card === 'double' ? { card } : { card, at: { row: 1, col: 1 } } } } }) as Match;
    expect(ids(transitionCues(cards, played('shield'), null))).toEqual(['card_shield']);
    expect(ids(transitionCues(cards, played('double'), null))).toEqual(['card_double']);
    const block = played('block');
    if (block.modifier !== 'power-cards') throw new Error('modifier');
    const withWall = { ...block, state: { ...block.state, game: { ...block.state.game, board: block.state.game.board.map((c, i) => (i === 24 ? 'wall' : c)) } } };
    expect(ids(transitionCues(cards, withWall as Match, null))).toEqual(['card_block', 'wall_appear']);
  });

  it('Secret Moves: the reveal plays first and a collision wall follows it', () => {
    const secret = createMatch('secret-moves', 'open-floor');
    if (secret.modifier !== 'secret-moves') throw new Error('modifier');
    const revealed = {
      ...secret,
      state: {
        ...secret.state,
        round: secret.state.round + 1,
        board: secret.state.board.map((c, i) => (i === 24 ? 'wall' : c)),
        lastRound: { moves: { p1: null, p2: null }, collision: { row: 3, col: 3 } },
      },
    };
    const cues = transitionCues(secret, revealed as Match, null);
    expect(ids(cues)).toEqual(['secret_reveal', 'wall_appear']);
    expect(cues[1]?.delayMs ?? 0).toBeGreaterThan(0);
  });

  it('is silent when nothing changed or the modifier differs', () => {
    expect(transitionCues(base, base, 'p1')).toEqual([]);
    expect(transitionCues(base, createMatch('fog', 'open-floor'), 'p1')).toEqual([]);
  });
});

describe('tapCues', () => {
  const at = { row: 0, col: 0 };

  it('selecting a piece clicks', () => {
    expect(ids(tapCues(IDLE, { interaction: { ...IDLE, selected: at }, action: null }, at))).toEqual(['piece_select']);
  });

  it('a tap that plays an action is left to the match change', () => {
    const move = { from: at, to: { row: 1, col: 1 }, kind: 'split' } as never;
    expect(tapCues({ ...IDLE, selected: at }, { interaction: IDLE, action: { type: 'move', move } }, at)).toEqual([]);
  });

  it('putting the selected piece back is silent; any other dead tap is refused', () => {
    expect(tapCues({ ...IDLE, selected: at }, { interaction: IDLE, action: null }, at)).toEqual([]);
    expect(ids(tapCues({ ...IDLE, selected: at }, { interaction: IDLE, action: null }, { row: 5, col: 5 }))).toEqual(['invalid']);
    expect(ids(tapCues(IDLE, { interaction: IDLE, action: null }, at))).toEqual(['invalid']);
  });

  it('choosing a Secret Moves destination clicks at a higher pitch', () => {
    const choice = { from: at, to: { row: 1, col: 1 }, kind: 'split' } as never;
    const cues = tapCues({ ...IDLE, selected: at }, { interaction: { ...IDLE, selected: at, choice }, action: null }, at);
    expect(ids(cues)).toEqual(['piece_select']);
    expect(cues[0]?.cents).toBeGreaterThan(0);
  });

  it('arming a card clicks; disarming and Double do not', () => {
    expect(ids(cardPressCues('shield', null))).toEqual(['piece_select']);
    expect(cardPressCues('shield', 'shield')).toEqual([]);
    expect(cardPressCues('double', null)).toEqual([]);
  });
});

describe('match start and end cues', () => {
  it('starts with the jingle, and Fog adds the mist', () => {
    expect(ids(matchStartCues('none'))).toEqual(['match_start']);
    expect(ids(matchStartCues('fog'))).toEqual(['match_start', 'fog_roll']);
  });

  it('plays win, lose or draw depending on the viewer', () => {
    expect(ids(outcomeCues({ winner: 'p1', p1: 30, p2: 19 }, 'p1'))).toEqual(['win']);
    expect(ids(outcomeCues({ winner: 'p2', p1: 19, p2: 30 }, 'p1'))).toEqual(['lose']);
    expect(ids(outcomeCues({ winner: 'draw', p1: 24, p2: 24 }, 'p1'))).toEqual(['draw']);
    expect(ids(outcomeCues({ winner: 'p2', p1: 19, p2: 30 }, null))).toEqual(['win']);
  });

  it('finds the only human seat', () => {
    expect(soleHumanSeat({ p1: true, p2: false })).toBe('p1');
    expect(soleHumanSeat({ p1: false, p2: true })).toBe('p2');
    expect(soleHumanSeat({ p1: true, p2: true })).toBeNull();
  });
});
