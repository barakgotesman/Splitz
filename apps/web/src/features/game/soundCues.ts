import { actingPlayers, matchOutcome } from '@splitz/shared';
import type { Card, Coord, Match, ModifierId, Outcome, Player } from '@splitz/shared';
import type { SoundCue } from '../../services/audio';
import { SOUND_CUE_CONFIG } from './soundConfig';
import { diffEvents } from './events';
import { boardOf, sameCoord } from './interaction';
import type { Interaction, TapResult } from './interaction';

/** The sound of each power card. */
const CARD_SOUND = { shield: 'card_shield', block: 'card_block', double: 'card_double' } as const satisfies Record<Card, SoundCue['id']>;

/**
 * Turns one change of the match into sounds. It only compares the boards and reads the events of
 * {@link diffEvents}; it never decides a rule. Moves: a vacated square means a jump, extra pieces
 * mean splits; converted pieces make the convert sound (a second, higher layer for three or more);
 * a new wall makes the wall sound; passes, floor warnings and shifts, cards and the Secret Moves
 * reveal have their own sounds. When the viewer's turn starts, "your turn" follows the rest.
 * @param prev - The match before.
 * @param next - The match after.
 * @param yourSeat - The seat of the person at this screen, or null on a shared device (no "your turn").
 * @returns The cues, in the order they should start.
 */
export function transitionCues(prev: Match, next: Match, yourSeat: Player | null): SoundCue[] {
  if (prev.modifier !== next.modifier) return [];
  const cfg = SOUND_CUE_CONFIG;
  const events = diffEvents(prev, next);
  const cues: SoundCue[] = [];
  /**
   * Says whether an event of a type happened.
   * @param type - Event type.
   * @returns True when present.
   */
  const has = (type: (typeof events)[number]['type']): boolean => events.some((event) => event.type === type);
  const reveal = has('reveal');
  const shift = has('floor-shift');

  for (const event of events) {
    switch (event.type) {
      case 'pass':
        cues.push({ id: 'pass_turn' });
        break;
      case 'floor-shift':
        cues.push({ id: 'floor_shift' });
        break;
      case 'floor-warning':
        cues.push({ id: 'floor_warning', delayMs: shift ? cfg.afterShiftMs : 0 });
        break;
      case 'card':
        cues.push({ id: CARD_SOUND[event.card] });
        break;
      case 'reveal':
        cues.push({ id: 'secret_reveal' });
        break;
    }
  }

  const before = boardOf(prev);
  const after = boardOf(next);
  let placed = 0;
  let vacated = 0;
  let converted = 0;
  let walled = 0;
  for (let i = 0; i < after.length; i += 1) {
    const a = before[i];
    const b = after[i];
    if (a === undefined || b === undefined || a === b) continue;
    const aPiece = a === 'p1' || a === 'p2';
    const bPiece = b === 'p1' || b === 'p2';
    if (a === 'empty' && bPiece) placed += 1;
    else if (aPiece && b === 'empty') vacated += 1;
    else if (aPiece && bPiece) converted += 1;
    else if (a === 'empty' && b === 'wall') walled += 1;
  }

  // A Secret Moves reveal plays its own sound first; the board changes follow once it has landed.
  const base = reveal ? cfg.afterRevealMs : 0;
  const splits = Math.max(0, placed - vacated);
  if (vacated > 0) cues.push({ id: 'move_jump', detune: true, delayMs: base });
  if (splits > 0) cues.push({ id: 'move_split', detune: true, delayMs: base });
  if (converted > 0) {
    const big = converted >= cfg.bigConversion;
    cues.push({ id: 'convert', detune: true, delayMs: base + cfg.convertLagMs, volume: big ? cfg.bigConvertVolume : 1 });
    if (big) cues.push({ id: 'convert', cents: cfg.layerCents, delayMs: base + cfg.convertLagMs + cfg.layerLagMs, volume: cfg.bigConvertVolume });
  }
  if (walled > 0 && !shift) cues.push({ id: 'wall_appear', delayMs: reveal ? base + cfg.wallLagMs : has('card') ? cfg.afterCardMs : 0 });

  if (yourSeat !== null && matchOutcome(next) === null && actingPlayers(next).includes(yourSeat) && !actingPlayers(prev).includes(yourSeat)) {
    const last = cues.reduce((max, cue) => Math.max(max, cue.delayMs ?? 0), 0);
    cues.push({ id: 'your_turn', delayMs: cues.length > 0 ? last + cfg.yourTurnLagMs : 0 });
  }
  return cues;
}

/**
 * Sounds for one tap on the board, from the interaction before it and the result after it. A tap
 * that plays an action makes no sound here (the match change does); a new selection or a chosen
 * destination clicks; anything else is refused.
 * @param prev - The interaction before the tap.
 * @param result - What the tap did, from `resolveTap`.
 * @param at - The tapped square.
 * @returns The cues.
 */
export function tapCues(prev: Interaction, result: TapResult, at: Coord): SoundCue[] {
  if (result.action) return [];
  const next = result.interaction;
  if (next.selected && !sameCoord(next.selected, prev.selected)) return [{ id: 'piece_select', detune: true }];
  if (next.choice && next.choice !== prev.choice) return [{ id: 'piece_select', cents: SOUND_CUE_CONFIG.layerCents }];
  // Tapping the selected piece again just puts it down.
  if (sameCoord(prev.selected, at) && !next.selected) return [];
  return [{ id: 'invalid' }];
}

/**
 * Sound for pressing a card button: arming Shield or Block (waiting for a target) clicks.
 * Double plays at once and gets its sound from the match change.
 * @param card - The pressed card.
 * @param armedBefore - The card that was armed before the press, or null.
 * @returns The cues.
 */
export function cardPressCues(card: Card, armedBefore: Card | null): SoundCue[] {
  if (card === 'double' || armedBefore === card) return [];
  return [{ id: 'piece_select', cents: SOUND_CUE_CONFIG.layerCents }];
}

/**
 * Sounds of the start of a match: the jingle, and for Fog the rolling mist after it.
 * @param modifier - The match's modifier.
 * @returns The cues.
 */
export function matchStartCues(modifier: ModifierId): SoundCue[] {
  const cues: SoundCue[] = [{ id: 'match_start' }];
  if (modifier === 'fog') cues.push({ id: 'fog_roll', delayMs: SOUND_CUE_CONFIG.fogLagMs });
  return cues;
}

/**
 * The jingle of a finished match. It starts a moment after the last move so it does not cover it.
 * @param outcome - The final result.
 * @param yourSeat - The seat of the person at this screen, or null on a shared device (a winner is a win).
 * @returns The cues.
 */
export function outcomeCues(outcome: Outcome, yourSeat: Player | null): SoundCue[] {
  const id = outcome.winner === 'draw' ? 'draw' : yourSeat === null || outcome.winner === yourSeat ? 'win' : 'lose';
  return [{ id, delayMs: SOUND_CUE_CONFIG.outcomeLagMs }];
}

/**
 * Says which seat the person at this screen plays, for the sounds that depend on it.
 * @param seats - Whether each seat is a human.
 * @param seats.p1 - Seat 1 is human.
 * @param seats.p2 - Seat 2 is human.
 * @returns The human's seat when exactly one seat is human, else null (shared device).
 */
export function soleHumanSeat(seats: { readonly p1: boolean; readonly p2: boolean }): Player | null {
  if (seats.p1 && !seats.p2) return 'p1';
  if (seats.p2 && !seats.p1) return 'p2';
  return null;
}
