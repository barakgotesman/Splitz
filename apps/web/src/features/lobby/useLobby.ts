import { useCallback, useEffect, useRef, useState } from 'react';
import type { BlobId, RoomPlayer, RoomSettings, RoomSnapshot } from '@splitz/shared';
import type { ClientErrorCode } from '../../api-client';
import { LOBBY_CONFIG } from './config';
import { inviteUrl } from './invite';
import { useCopy } from './useCopy';
import type { CopyControl } from './useCopy';
import { useEmotePanel } from './useEmotePanel';
import type { EmotePanel } from './useEmotePanel';
import { useRoomRoute } from './useRoomRoute';
import type { RoomRouteStatus } from './useRoomRoute';

/** What the Start area shows. */
export type StartState =
  /** The host can start now. */
  | 'ready'
  /** The host is waiting for a second player. */
  | 'waiting-opponent'
  /** The second player dropped and has a minute to come back. */
  | 'waiting-reconnect'
  /** A guest waits for the host. */
  | 'waiting-host';

/** What `useLobby` returns. */
export interface Lobby {
  readonly status: RoomRouteStatus;
  readonly snapshot: RoomSnapshot | null;
  /** True when the socket is down while a room is shown. */
  readonly offline: boolean;
  /** The settings to show: the host's latest pick at once, then the server's. */
  readonly settings: RoomSettings | null;
  readonly isHost: boolean;
  readonly start: StartState;
  /** The other seat, when someone sits there. */
  readonly opponent: RoomPlayer | null;
  /** My own seat. */
  readonly me: RoomPlayer | null;
  readonly url: string;
  readonly inviteCopy: CopyControl;
  readonly codeCopy: CopyControl;
  readonly emotes: EmotePanel;
  /** Error of the last failed action, as a code for the screen to translate. */
  readonly error: ClientErrorCode | null;
  readonly starting: boolean;
  /** True for a moment after this player became host because the host left. */
  readonly becameHost: boolean;
  readonly confirmLeave: boolean;
  readonly askLeave: () => void;
  readonly cancelLeave: () => void;
  readonly leave: () => void;
  readonly changeSettings: (patch: Partial<RoomSettings>) => void;
  readonly startMatch: () => void;
  /** Asks for a different blob for my seat; a refusal shows as `error`. */
  readonly changeBlob: (blob: BlobId) => void;
  /** False against a server that predates character choice; the lobby then hides the picker. */
  readonly canChooseBlob: boolean;
  readonly copyInvite: () => void;
  readonly copyCode: () => void;
}

/** A settings pick that is waiting for the server, tied to the settings it was made on top of. */
interface Draft {
  readonly base: RoomSettings;
  readonly value: RoomSettings;
}

/**
 * The Lobby's logic: route guard, invite and code copying, the host's settings (applied on screen at
 * once, then confirmed by the server), starting the match, leaving and the emotes.
 * @returns The state to draw and the actions to call.
 * @throws If used outside `RoomProvider` or a router.
 */
export function useLobby(): Lobby {
  const { room, status, leaveRoom } = useRoomRoute('lobby');
  const emotes = useEmotePanel();
  const inviteCopy = useCopy();
  const codeCopy = useCopy();
  const [draft, setDraft] = useState<Draft | null>(null);
  const [error, setError] = useState<ClientErrorCode | null>(null);
  const [starting, setStarting] = useState(false);
  const [confirmLeave, setConfirmLeave] = useState(false);
  const [becameHost, setBecameHost] = useState(false);
  const wasHost = useRef<boolean | null>(null);

  const snapshot = room.snapshot;
  const isHost = snapshot?.you.isHost ?? false;

  // The host left and the server made this player host: say so once, because the settings and the
  // Start button change under their hands.
  useEffect(() => {
    if (!snapshot) return undefined;
    const previous = wasHost.current;
    wasHost.current = snapshot.you.isHost;
    if (previous === false && snapshot.you.isHost) {
      const show = setTimeout(() => setBecameHost(true), 0);
      const hide = setTimeout(() => setBecameHost(false), LOBBY_CONFIG.emoteShowMs * 2);
      return () => {
        clearTimeout(show);
        clearTimeout(hide);
      };
    }
    return undefined;
  }, [snapshot]);

  const settings = snapshot ? (draft && draft.base === snapshot.settings ? draft.value : snapshot.settings) : null;

  const changeSettings = useCallback(
    (patch: Partial<RoomSettings>) => {
      if (!snapshot || !snapshot.you.isHost) return;
      const next: RoomSettings = { ...(settings ?? snapshot.settings), ...patch };
      setError(null);
      setDraft({ base: snapshot.settings, value: next });
      void room.updateSettings(next).then((result) => {
        if (!result.ok) {
          setDraft(null);
          setError(result.code);
        }
      });
    },
    [snapshot, settings, room],
  );

  const startMatch = useCallback(() => {
    if (starting) return;
    setError(null);
    setStarting(true);
    void room.start().then((result) => {
      setStarting(false);
      if (!result.ok) setError(result.code);
    });
  }, [room, starting]);

  const changeBlob = useCallback(
    (blob: BlobId) => {
      setError(null);
      void room.updateBlob(blob).then((result) => {
        if (!result.ok) setError(result.code);
      });
    },
    [room],
  );

  const me = snapshot?.players.find((p) => p.player === snapshot.you.player) ?? null;
  const opponent = snapshot?.players.find((p) => p.player !== snapshot.you.player) ?? null;
  const url = snapshot ? inviteUrl(window.location.origin, snapshot.code) : '';

  let start: StartState = 'waiting-host';
  if (isHost) start = !opponent ? 'waiting-opponent' : opponent.connected ? 'ready' : 'waiting-reconnect';

  return {
    status,
    snapshot,
    offline: snapshot !== null && room.connection !== 'connected',
    settings,
    isHost,
    start,
    opponent,
    me,
    url,
    inviteCopy,
    codeCopy,
    emotes,
    error,
    starting,
    becameHost,
    confirmLeave,
    askLeave: () => setConfirmLeave(true),
    cancelLeave: () => setConfirmLeave(false),
    leave: () => void leaveRoom(),
    changeSettings,
    startMatch,
    changeBlob,
    canChooseBlob: !room.legacyServer,
    copyInvite: () => inviteCopy.copy(url),
    copyCode: () => codeCopy.copy(snapshot?.code ?? ''),
  };
}
