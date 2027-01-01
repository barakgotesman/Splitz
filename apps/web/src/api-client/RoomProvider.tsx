import { createContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { loadRoomSession } from '../storage';
import { resolveServerUrl } from './config';
import { createRoomClient } from './roomClient';
import { createSocketIoSocket } from './socketFactory';
import type { RoomClient } from './types';

/** Carries the one `RoomClient` of the app. Read it with `useRoom`. */
export const RoomClientContext = createContext<RoomClient | null>(null);

/** Props for `RoomProvider`. */
export interface RoomProviderProps {
  readonly children: ReactNode;
  /** Use this client instead of building one (tests). */
  readonly client?: RoomClient;
}

/**
 * Builds the app's online client and shares it. If this tab holds a seat token (a reload during an
 * online match), it connects right away so the seat is resumed; otherwise the socket stays closed
 * until a screen creates or joins a room.
 * @param props - Component props.
 * @param props.children - App content.
 * @param props.client - Optional ready-made client, for tests.
 * @returns The provider element.
 */
export function RoomProvider({ children, client }: RoomProviderProps) {
  const [built] = useState<RoomClient>(
    () =>
      client ?? createRoomClient({ createSocket: createSocketIoSocket, serverUrl: resolveServerUrl(import.meta.env) }),
  );
  const active = useMemo(() => client ?? built, [client, built]);

  useEffect(() => {
    if (loadRoomSession()) active.connect();
    // StrictMode mounts twice; `connect()` after `disconnect()` reopens the same socket, so this is safe.
    return () => active.disconnect();
  }, [active]);

  return <RoomClientContext.Provider value={active}>{children}</RoomClientContext.Provider>;
}
