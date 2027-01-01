import { useContext, useEffect, useRef, useSyncExternalStore } from 'react';
import { RoomClientContext } from './RoomProvider';
import type { EmoteEvent, RoomClient, RoomClientState } from './types';

/** What `useRoom` returns: the live state plus every action of the client. */
export type UseRoom = RoomClientState & Omit<RoomClient, 'getState' | 'subscribe' | 'onEmote'>;

/**
 * Reads the shared online client.
 * @returns The client.
 * @throws If used outside `RoomProvider`.
 */
export function useRoomClient(): RoomClient {
  const client = useContext(RoomClientContext);
  if (!client) throw new Error('useRoom must be used inside RoomProvider');
  return client;
}

/**
 * The online session for a screen: the current room snapshot, the connection state and the actions.
 * Re-renders when any of them changes. Every action returns a `Result` with an error code, never text.
 * @returns State fields (`snapshot`, `connection`, `resuming`, `closed`) and action methods.
 * @throws If used outside `RoomProvider`.
 */
export function useRoom(): UseRoom {
  const client = useRoomClient();
  const state = useSyncExternalStore(client.subscribe, client.getState, client.getState);
  return { ...state, ...client };
}

/**
 * Calls `handler` for every emote received while the component is mounted.
 * @param handler - Called with the sender and the emote id.
 * @returns Nothing.
 * @throws If used outside `RoomProvider`.
 */
export function useEmotes(handler: (event: EmoteEvent) => void): void {
  const client = useRoomClient();
  const latest = useRef(handler);
  useEffect(() => {
    latest.current = handler;
  }, [handler]);
  useEffect(() => client.onEmote((event) => latest.current(event)), [client]);
}
