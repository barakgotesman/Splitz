import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { actingPlayers, legalMoves, matchOutcome } from '@splitz/shared';
import type { Action, Card, Coord, Match, Outcome, Player, RoomSnapshot } from '@splitz/shared';
import type { ClientErrorCode, Result } from '../../api-client';
import type { BoardScene } from '../../rendering';
import { useAudio } from '../../services/audio';
import type { SoundPlayer } from '../../services/audio';
import { GAME_CONFIG } from '../game/config';
import { diffEvents, pickNotice } from '../game/events';
import { IDLE, resolveTap } from '../game/interaction';
import type { Interaction } from '../game/interaction';
import { phaseKey } from '../game/useGameController';
import type { GameController, Notice } from '../game/useGameController';
import { cardPressCues, outcomeCues, tapCues, transitionCues } from '../game/soundCues';
import { buildScene, scoresOf, viewOutcome } from '../game/viewModel';
import type { Scores } from '../game/viewModel';
import { matchFromView } from './matchFromView';
import { seatBlobs } from './onlineView';

/** What the online match screen needs: the state of the view and the things the player can do. */
export interface OnlineController
  extends Pick<
    GameController,
    | 'match'
    | 'viewer'
    | 'view'
    | 'scores'
    | 'scene'
    | 'interaction'
    | 'legal'
    | 'canAct'
    | 'notice'
    | 'cardsAvailable'
    | 'tapCell'
    | 'pressCard'
    | 'lockIn'
    | 'cancel'
    | 'revealSeat'
    | 'finishReveal'
  > {
  /** The final piece counts, once the match is over. */
  readonly outcome: Outcome | null;
  /** True when it is the viewer's turn to act (or to choose, in Secret Moves), whether or not they may send now. */
  readonly myTurn: boolean;
  /** True while an action is waiting for the server's answer. */
  readonly sending: boolean;
  /** The server's refusal of the last action, as a code, or null. */
  readonly error: ClientErrorCode | null;
}

/** Options of {@link useOnlineController}. */
export interface OnlineControllerOptions {
  /** A snapshot of a room that has a match (`view` is not null). */
  readonly snapshot: RoomSnapshot & { readonly view: NonNullable<RoomSnapshot['view']> };
  /** True while the socket is down: nobody can send. */
  readonly offline: boolean;
  /** Sends an action to the server. */
  readonly sendAction: (action: Action) => Promise<Result>;
  /** Overrides the notice duration, for tests. */
  readonly noticeMs?: number;
  /** Plays the sound cues; defaults to the app's audio player. Tests pass a fake. */
  readonly audio?: SoundPlayer;
}

const NO_CARDS: Readonly<Record<Card, boolean>> = { shield: false, block: false, double: false };

/**
 * The brain of the online match screen. It plays the same role as `useGameController` but the match
 * lives on the server: this hook rebuilds a match from the seat's view (only to ask the shared engine
 * what is legal), keeps the player's selection, and sends each completed action with `sendAction`.
 * The server validates everything again, so a stale or refused action only shows an error.
 * @param options - The snapshot, the connection state and the send function.
 * @param options.snapshot - Room snapshot with a view.
 * @param options.offline - Whether the socket is down.
 * @param options.sendAction - Sends an action.
 * @param options.noticeMs - Notice duration override.
 * @param options.audio - Sound player override for tests.
 * @returns State to draw and actions to call.
 */
export function useOnlineController({ snapshot, offline, sendAction, noticeMs, audio }: OnlineControllerOptions): OnlineController {
  const appAudio = useAudio();
  const sound: SoundPlayer = audio ?? appAudio;
  const { view } = snapshot;
  const viewer: Player = snapshot.you.player;
  const blobs = useMemo(() => seatBlobs(snapshot), [snapshot]);
  const match = useMemo(() => matchFromView(view), [view]);
  const [interaction, setInteraction] = useState<Interaction>(IDLE);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<ClientErrorCode | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [tracked, setTracked] = useState<Match>(match);
  const noticeId = useRef(0);
  const hideMs = noticeMs ?? GAME_CONFIG.noticeMs;

  // A new snapshot also arrives for things that are not moves (a player reconnecting, settings), and
  // each one is a new object. Only a change of the turn's key can hold news worth a notice.
  if (tracked !== match) {
    setTracked(match);
    if (phaseKey(tracked) !== phaseKey(match)) {
      const event = pickNotice(diffEvents(tracked, match));
      if (event) {
        noticeId.current += 1;
        setNotice({ id: noticeId.current, event });
      }
    }
  }

  // Sounds come from comparing the previous match with the new one. A snapshot that is not a new
  // turn (a reconnect, a settings change) has the same key and stays silent, like the notices.
  const previous = useRef<Match>(match);
  useEffect(() => {
    const before = previous.current;
    previous.current = match;
    if (before !== match && phaseKey(before) !== phaseKey(match)) sound.playCues(transitionCues(before, match, viewer));
  }, [match, sound, viewer]);

  useEffect(() => {
    if (!notice) return undefined;
    const timer = setTimeout(() => setNotice((n) => (n?.id === notice.id ? null : n)), hideMs);
    return () => clearTimeout(timer);
  }, [notice, hideMs]);

  const outcome: Outcome | null = viewOutcome(view) ?? matchOutcome(match);
  const jinglePlayed = useRef(false);
  useEffect(() => {
    if (!outcome || jinglePlayed.current) return;
    jinglePlayed.current = true;
    sound.playCues(outcomeCues(outcome, viewer));
  }, [outcome, sound, viewer]);
  const playing = snapshot.phase === 'playing' && !outcome;
  const myTurn = playing && actingPlayers(match).includes(viewer);
  const canAct = myTurn && !sending && !offline;
  const legal = useMemo(() => (canAct ? legalMoves(match, viewer) : []), [canAct, match, viewer]);
  const scores: Scores = useMemo(() => scoresOf(view), [view]);
  const showReveal = match.modifier === 'secret-moves' && interaction.selected === null && interaction.choice === null;
  const scene: BoardScene = useMemo(
    () => buildScene({ view, viewer, blobs, match, legal, interaction, showReveal }),
    [view, viewer, blobs, match, legal, interaction, showReveal],
  );

  const cardsAvailable = useMemo<Readonly<Record<Card, boolean>>>(() => {
    if (!canAct || match.modifier !== 'power-cards') return NO_CARDS;
    const { cards, cardPlayedThisTurn, extraSplitDue } = match.state;
    if (cardPlayedThisTurn || extraSplitDue) return NO_CARDS;
    return { ...cards[viewer] };
  }, [canAct, match, viewer]);

  /**
   * Sends an action and remembers a refusal. While it is in flight nothing else can be sent.
   * @param action - The action to send.
   * @returns Nothing.
   */
  const send = useCallback(
    (action: Action): void => {
      setError(null);
      setSending(true);
      void sendAction(action).then((result) => {
        setSending(false);
        if (!result.ok) {
          setError(result.code);
          sound.play('invalid');
        }
      });
    },
    [sendAction, sound],
  );

  const tapCell = useCallback(
    (at: Coord) => {
      if (!canAct) return;
      const result = resolveTap(match, viewer, interaction, at);
      setInteraction(result.interaction);
      sound.playCues(tapCues(interaction, result, at));
      if (result.action) send(result.action);
    },
    [canAct, match, viewer, interaction, send, sound],
  );

  const pressCard = useCallback(
    (card: Card) => {
      if (!cardsAvailable[card]) return;
      if (card === 'double') {
        setInteraction(IDLE);
        send({ type: 'card', play: { card: 'double' } });
        return;
      }
      sound.playCues(cardPressCues(card, interaction.cardMode));
      setInteraction((prev) => (prev.cardMode === card ? IDLE : { selected: null, cardMode: card, choice: null }));
    },
    [cardsAvailable, send, sound, interaction.cardMode],
  );

  const lockIn = useCallback(() => {
    if (!canAct || !interaction.choice) return;
    const choice = interaction.choice;
    setInteraction(IDLE);
    send({ type: 'move', move: choice });
  }, [canAct, interaction.choice, send]);

  const cancel = useCallback(() => setInteraction(IDLE), []);
  const finishReveal = useCallback(() => undefined, []);

  return {
    match,
    viewer,
    view,
    scores,
    scene,
    interaction,
    legal,
    canAct,
    notice,
    cardsAvailable,
    tapCell,
    pressCard,
    lockIn,
    cancel,
    revealSeat: null,
    finishReveal,
    outcome,
    myTurn,
    sending,
    error,
  };
}
