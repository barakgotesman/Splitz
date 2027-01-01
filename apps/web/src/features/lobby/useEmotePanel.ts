import { useCallback, useEffect, useRef, useState } from 'react';
import type { EmoteId, Player } from '@splitz/shared';
import { useEmotes, useRoom } from '../../api-client';
import type { ClientErrorCode } from '../../api-client';
import { useAudio } from '../../services/audio';
import { LOBBY_CONFIG } from './config';

/** An emote received from a player, shown for a moment. */
export interface ShownEmote {
  readonly id: number;
  readonly from: Player;
  readonly emote: EmoteId;
}

/** What `useEmotePanel` returns. */
export interface EmotePanel {
  /** Emotes on screen right now, oldest first. */
  readonly shown: readonly ShownEmote[];
  /** True while the client-side cooldown runs (the server enforces the same limit). */
  readonly cooling: boolean;
  /** An error code from the last send (`emote_too_fast` is expected now and then), or null. */
  readonly error: ClientErrorCode | null;
  /** Sends an emote; ignored during the cooldown. */
  readonly send: (emote: EmoteId) => void;
}

/**
 * The emote logic shared by the Lobby and the online match: the list of emotes received, the
 * 2-second cooldown after sending, and the last error. The server is the real limiter; the client
 * cooldown only keeps the buttons from inviting a refusal.
 * @returns The panel state and the send function.
 * @throws If used outside `RoomProvider`.
 */
export function useEmotePanel(): EmotePanel {
  const room = useRoom();
  const audio = useAudio();
  const [shown, setShown] = useState<readonly ShownEmote[]>([]);
  const [cooling, setCooling] = useState(false);
  const [error, setError] = useState<ClientErrorCode | null>(null);
  const nextId = useRef(0);
  const timers = useRef(new Set<ReturnType<typeof setTimeout>>());

  useEffect(() => {
    const pending = timers.current;
    return () => pending.forEach((timer) => clearTimeout(timer));
  }, []);

  /**
   * Runs a callback later and remembers the timer so it is cleared on unmount.
   * @param fn - Callback.
   * @param ms - Delay in milliseconds.
   * @returns Nothing.
   */
  const later = useCallback((fn: () => void, ms: number): void => {
    const timer = setTimeout(() => {
      timers.current.delete(timer);
      fn();
    }, ms);
    timers.current.add(timer);
  }, []);

  useEmotes(
    useCallback(
      (event) => {
        audio.play('emote_pop', { detune: true });
        nextId.current += 1;
        const id = nextId.current;
        setShown((list) => [...list, { id, from: event.from, emote: event.emote }].slice(-LOBBY_CONFIG.emoteMaxShown));
        later(() => setShown((list) => list.filter((item) => item.id !== id)), LOBBY_CONFIG.emoteShowMs);
      },
      [later, audio],
    ),
  );

  const send = useCallback(
    (emote: EmoteId) => {
      if (cooling) return;
      setError(null);
      audio.play('emote_pop', { cents: 200 });
      setCooling(true);
      later(() => setCooling(false), LOBBY_CONFIG.emoteCooldownMs);
      void room.sendEmote(emote).then((result) => {
        if (!result.ok) setError(result.code);
      });
    },
    [cooling, room, later, audio],
  );

  return { shown, cooling, error, send };
}
