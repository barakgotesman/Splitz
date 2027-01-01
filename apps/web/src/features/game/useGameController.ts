import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  actingPlayers,
  createMatch,
  createRng,
  legalMoves,
  matchOutcome,
  opponentOf,
  play,
  scoreBoard,
  viewFor,
} from '@splitz/shared';
import type { Action, Card, Coord, Match, MatchView, Move, Outcome, Player } from '@splitz/shared';
import type { BoardScene } from '../../rendering';
import { useAudio } from '../../services/audio';
import type { SoundPlayer } from '../../services/audio';
import type { AiEngine } from '../../workers';
import { GAME_CONFIG } from './config';
import { diffEvents, pickNotice } from './events';
import type { GameEvent } from './events';
import { IDLE, boardOf, resolveTap } from './interaction';
import type { Interaction } from './interaction';
import { cpuSeat, handoverRequired, viewerSeat } from './seating';
import { cardPressCues, outcomeCues, soleHumanSeat, tapCues, transitionCues } from './soundCues';
import type { ResolvedGame } from './types';
import { buildScene, scoresOf } from './viewModel';
import type { Scores } from './viewModel';

/** Options of {@link useGameController}. */
export interface GameControllerOptions {
  readonly game: ResolvedGame;
  /** Computes the computer's actions (a web worker in the app, a fake in tests). */
  readonly engine: AiEngine;
  /** True while something covers the board, such as the modifier reveal: nobody acts. */
  readonly paused: boolean;
  /** Plays the sound cues; defaults to the app's audio player (silent outside an `AudioProvider`). Tests pass a fake. */
  readonly audio?: SoundPlayer;
  /** Overrides of the timings in `GAME_CONFIG`, for tests. */
  readonly timings?: Partial<{ thinkMs: number; followUpMs: number; noticeMs: number }>;
}

/** A notice on screen, with an id so the same event twice still re-renders and re-announces. */
export interface Notice {
  readonly id: number;
  readonly event: GameEvent;
}

/** What the Game screen needs: the state to show and the things the player can do. */
export interface GameController {
  readonly match: Match;
  /** Whose screen is shown. */
  readonly viewer: Player;
  /** What that player may see. */
  readonly view: MatchView;
  readonly scores: Scores;
  readonly scene: BoardScene;
  readonly interaction: Interaction;
  readonly legal: readonly Move[];
  /** The final result once the match is over or forfeited. */
  readonly outcome: Outcome | null;
  /** True when the viewer may act right now. */
  readonly canAct: boolean;
  /** True while the computer is due to act. */
  readonly thinking: boolean;
  /** True when the AI could not compute a move. */
  readonly aiFailed: boolean;
  /** True when the screen must be hidden behind "pass the device". */
  readonly handover: boolean;
  readonly notice: Notice | null;
  /** Which cards the viewer can play right now (Power Cards only; all false otherwise). */
  readonly cardsAvailable: Readonly<Record<Card, boolean>>;
  /** Taps a square. */
  readonly tapCell: (at: Coord) => void;
  /** Plays Double now, or arms Shield/Block to pick a target. Pressing an armed card again cancels it. */
  readonly pressCard: (card: Card) => void;
  /** Secret Moves: locks in the chosen move. */
  readonly lockIn: () => void;
  /** Clears the current selection and any armed card. */
  readonly cancel: () => void;
  /** The viewer has taken the device: reveal their screen. */
  readonly acknowledgeHandover: () => void;
  /**
   * Same-device Secret Moves: the seat that locked in last and must still show the other player the
   * revealed moves before the device is handed over. Null at any other time.
   */
  readonly revealSeat: Player | null;
  /** Ends the reveal of the last round; the next player then gets the hand-over screen. */
  readonly finishReveal: () => void;
  /** Ends the match now with the opponent of `loser` winning. */
  readonly forfeit: (loser: Player) => void;
  /** Asks the AI again after a failure. */
  readonly retryAi: () => void;
}

/**
 * A key that changes whenever the seat due to act has a new decision to make. The AI effect
 * re-runs on a new key and ignores everything else, so a human acting during Secret Moves does
 * not cancel the computer's pending choice.
 * @param match - The current match.
 * @returns The key.
 */
export function phaseKey(match: Match): string {
  switch (match.modifier) {
    case 'secret-moves':
      return `sm-${match.state.round}`;
    case 'fog':
    case 'none':
      return `${match.modifier}-${match.state.turn}-${match.state.current}`;
    case 'shifting-floor':
      return `fl-${match.state.game.turn}-${match.state.game.current}`;
    case 'power-cards': {
      const { game, cardPlayedThisTurn, extraSplitDue, doubleActive } = match.state;
      return `pc-${game.turn}-${game.current}-${cardPlayedThisTurn}-${doubleActive}-${extraSplitDue}`;
    }
  }
}

/**
 * Builds the result of a forfeit: final piece counts from the board, the opponent of the quitter wins.
 * @param match - The match being abandoned.
 * @param loser - The seat that gives up.
 * @returns The outcome.
 */
export function forfeitOutcome(match: Match, loser: Player): Outcome {
  const counts = scoreBoard(boardOf(match));
  return { winner: opponentOf(loser), p1: counts.p1, p2: counts.p2 };
}

const NO_CARDS: Readonly<Record<Card, boolean>> = { shield: false, block: false, double: false };

/**
 * The brain of the Game screen. It owns the match (always through the shared engine, never local
 * rules), the player's selection, the computer's turn loop and the notices. The computer is asked
 * for one action at a time through the injected engine, with a short think delay, and the loop
 * continues while it is still due to act (a card, then the move, then the extra split).
 * @param options - The game, the AI engine and whether play is paused.
 * @param options.game - The resolved game.
 * @param options.engine - The AI engine.
 * @param options.paused - Whether play is paused.
 * @param options.audio - Sound player override for tests.
 * @param options.timings - Timing overrides for tests.
 * @returns The state to show and the actions to call.
 */
export function useGameController({ game, engine, paused, audio, timings }: GameControllerOptions): GameController {
  const appAudio = useAudio();
  const sound: SoundPlayer = audio ?? appAudio;
  const humanSeat = soleHumanSeat({ p1: game.seats.p1.kind === 'human', p2: game.seats.p2.kind === 'human' });
  const [match, setMatch] = useState<Match>(() => createMatch(game.modifier, game.board));
  const matchRef = useRef(match);
  const rngRef = useRef(createRng(game.seed + 1));
  const aiRngRef = useRef(createRng(game.seed + 2));
  const noticeIdRef = useRef(0);
  const [interaction, setInteraction] = useState<Interaction>(IDLE);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [forfeited, setForfeited] = useState<Outcome | null>(null);
  const [shownSeat, setShownSeat] = useState<Player | null>(null);
  const [revealSeat, setRevealSeat] = useState<Player | null>(null);
  const [aiFailed, setAiFailed] = useState(false);
  const [retry, setRetry] = useState(0);

  const thinkMs = timings?.thinkMs;
  const followUpMs = timings?.followUpMs ?? GAME_CONFIG.followUpDelayMs;
  const noticeMs = timings?.noticeMs ?? GAME_CONFIG.noticeMs;

  const aiSeat = cpuSeat(game);
  const outcome = matchOutcome(match) ?? forfeited;
  // While a round's reveal is pending, the player who locked in last keeps the screen: the other
  // player has not seen the moves yet and must not be handed the device before they are shown.
  const viewer = revealSeat ?? viewerSeat(game, match);
  const acting = actingPlayers(match);
  const handover = !paused && !outcome && revealSeat === null && handoverRequired(game, shownSeat, viewer);
  const canAct = !paused && !outcome && !handover && revealSeat === null && game.seats[viewer].kind === 'human' && acting.includes(viewer);
  const aiDue = aiSeat !== null && acting.includes(aiSeat) && !outcome;
  const thinking = aiDue && !paused && !aiFailed;
  const key = phaseKey(match);

  /**
   * Plays an action through the engine and records what changed. An illegal action is ignored, so a
   * stale tap can never corrupt the match.
   * @param seat - Who acts.
   * @param action - What they do.
   * @returns True when the action was played.
   */
  const apply = useCallback((seat: Player, action: Action): boolean => {
    const before = matchRef.current;
    let after: Match;
    try {
      after = play(before, seat, action, rngRef.current);
    } catch {
      return false;
    }
    matchRef.current = after;
    setMatch(after);
    // Sounds come from comparing the two matches, so no rule is repeated here.
    sound.playCues(transitionCues(before, after, humanSeat));
    // A same-device Secret Moves round just resolved: the last player to lock in sees the reveal first.
    const sameDevice = game.seats.p1.kind === 'human' && game.seats.p2.kind === 'human';
    if (
      sameDevice &&
      before.modifier === 'secret-moves' &&
      after.modifier === 'secret-moves' &&
      after.state.round !== before.state.round &&
      matchOutcome(after) === null
    ) {
      setRevealSeat(seat);
    }
    const event = pickNotice(diffEvents(before, after));
    if (event) {
      noticeIdRef.current += 1;
      setNotice({ id: noticeIdRef.current, event });
    }
    return true;
  }, [game.seats, sound, humanSeat]);

  // The match just ended (played out or forfeited): the win, lose or draw jingle, once.
  const jinglePlayed = useRef(false);
  useEffect(() => {
    if (!outcome || jinglePlayed.current) return;
    jinglePlayed.current = true;
    sound.playCues(outcomeCues(outcome, humanSeat));
  }, [outcome, sound, humanSeat]);

  // The computer's loop: one engine request per effect run, after a short pause. The effect re-runs
  // when the computer has a new decision (new phase key), which continues a multi-step turn.
  useEffect(() => {
    if (!aiDue || paused || aiSeat === null || game.difficulty === null) return undefined;
    const difficulty = game.difficulty;
    let stale = false;
    const current = matchRef.current;
    const followUp = current.modifier === 'power-cards' && (current.state.cardPlayedThisTurn || current.state.extraSplitDue);
    const delay = followUp ? followUpMs : (thinkMs ?? GAME_CONFIG.thinkDelayMs[difficulty]);
    const timer = setTimeout(() => {
      const seed = Math.floor(aiRngRef.current.next() * 2 ** 31);
      engine
        .choose({ match: matchRef.current, player: aiSeat, difficulty, seed })
        .then((action) => {
          if (stale) return;
          if (!apply(aiSeat, action)) setAiFailed(true);
        })
        .catch(() => {
          if (!stale) setAiFailed(true);
        });
    }, delay);
    return () => {
      stale = true;
      clearTimeout(timer);
    };
    // `key` stands for the parts of the match that start a new AI decision; `retry` re-arms it after a failure.
  }, [aiDue, paused, aiSeat, key, retry, engine, apply, game.difficulty, thinkMs, followUpMs]);

  useEffect(() => {
    if (!notice) return undefined;
    const timer = setTimeout(() => setNotice((n) => (n?.id === notice.id ? null : n)), noticeMs);
    return () => clearTimeout(timer);
  }, [notice, noticeMs]);

  const view = useMemo(() => viewFor(match, viewer), [match, viewer]);
  const legal = useMemo(() => (canAct ? legalMoves(match, viewer) : []), [canAct, match, viewer]);
  const scores = useMemo(() => scoresOf(view), [view]);
  const blobs = useMemo(() => ({ p1: game.seats.p1.blob, p2: game.seats.p2.blob }), [game.seats]);
  const showReveal = match.modifier === 'secret-moves' && interaction.selected === null && interaction.choice === null;
  const scene = useMemo(
    () => buildScene({ view, viewer, blobs, match, legal, interaction, showReveal }),
    [view, viewer, blobs, match, legal, interaction, showReveal],
  );

  const cardsAvailable = useMemo<Readonly<Record<Card, boolean>>>(() => {
    if (!canAct || match.modifier !== 'power-cards') return NO_CARDS;
    const { cards, cardPlayedThisTurn, extraSplitDue } = match.state;
    if (cardPlayedThisTurn || extraSplitDue) return NO_CARDS;
    return { ...cards[viewer] };
  }, [canAct, match, viewer]);

  const tapCell = useCallback(
    (at: Coord) => {
      if (!canAct) return;
      const result = resolveTap(matchRef.current, viewer, interaction, at);
      setInteraction(result.interaction);
      sound.playCues(tapCues(interaction, result, at));
      if (result.action) apply(viewer, result.action);
    },
    [canAct, viewer, interaction, apply, sound],
  );

  const pressCard = useCallback(
    (card: Card) => {
      if (!cardsAvailable[card]) return;
      if (card === 'double') {
        setInteraction(IDLE);
        apply(viewer, { type: 'card', play: { card: 'double' } });
        return;
      }
      sound.playCues(cardPressCues(card, interaction.cardMode));
      setInteraction((prev) => (prev.cardMode === card ? IDLE : { selected: null, cardMode: card, choice: null }));
    },
    [cardsAvailable, viewer, apply, sound, interaction.cardMode],
  );

  const lockIn = useCallback(() => {
    if (!canAct || !interaction.choice) return;
    const choice = interaction.choice;
    setInteraction(IDLE);
    apply(viewer, { type: 'move', move: choice });
  }, [canAct, interaction.choice, viewer, apply]);

  const cancel = useCallback(() => setInteraction(IDLE), []);
  const acknowledgeHandover = useCallback(() => setShownSeat(viewer), [viewer]);
  const finishReveal = useCallback(() => {
    setRevealSeat(null);
    // Forget who has looked, so the next player always gets the hand-over screen.
    setShownSeat(null);
  }, []);
  const forfeit = useCallback((loser: Player) => setForfeited(forfeitOutcome(matchRef.current, loser)), []);
  const retryAi = useCallback(() => {
    setAiFailed(false);
    setRetry((n) => n + 1);
  }, []);

  return {
    match,
    viewer,
    view,
    scores,
    scene,
    interaction,
    legal,
    outcome,
    canAct,
    thinking,
    aiFailed,
    handover,
    notice,
    cardsAvailable,
    tapCell,
    pressCard,
    lockIn,
    cancel,
    acknowledgeHandover,
    revealSeat,
    finishReveal,
    forfeit,
    retryAi,
  };
}
