import { useCallback, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useRoom } from '../../api-client';
import type { UseRoom } from '../../api-client';
import { LOBBY_CONFIG } from './config';

/** The two room screens: the Lobby and the online match (which also shows its result). */
export type RoomScreen = 'lobby' | 'game';

/** What a room screen should draw. */
export type RoomRouteStatus = 'resuming' | 'closed' | 'redirecting' | 'ready';

/** What `useRoomRoute` returns. */
export interface RoomRoute {
  readonly room: UseRoom;
  readonly status: RoomRouteStatus;
  /** Leaves the room for good and goes Home. The guard stands down meanwhile, so it cannot bounce to Join. */
  readonly leaveRoom: () => Promise<void>;
}

/**
 * Keeps a room screen on the right route. With no seat it goes to Join (unless the seat is being
 * resumed or the room was closed, which the screen explains); a running or finished match moves the
 * Lobby to the match screen; a room back in the lobby moves the match screen back.
 * @param screen - Which screen is using the guard.
 * @returns The room, what to draw and a leave function.
 * @throws If used outside `RoomProvider` or a router.
 */
export function useRoomRoute(screen: RoomScreen): RoomRoute {
  const room = useRoom();
  const navigate = useNavigate();
  const leaving = useRef(false);
  const { snapshot, resuming, closed } = room;
  const phase = snapshot?.phase ?? null;

  let target: string | null = null;
  if (!snapshot) {
    if (!resuming && !closed) target = LOBBY_CONFIG.routes.join;
  } else if (screen === 'lobby' && phase !== 'lobby') {
    target = LOBBY_CONFIG.routes.game;
  } else if (screen === 'game' && phase === 'lobby') {
    target = LOBBY_CONFIG.routes.lobby;
  }

  useEffect(() => {
    if (target && !leaving.current) navigate(target, { replace: true });
  }, [target, navigate]);

  const leaveRoom = useCallback(async () => {
    leaving.current = true;
    await room.leave();
    navigate(LOBBY_CONFIG.routes.home, { replace: true });
  }, [room, navigate]);

  let status: RoomRouteStatus = 'ready';
  if (target) status = 'redirecting';
  else if (!snapshot) status = closed ? 'closed' : 'resuming';
  return { room, status, leaveRoom };
}
