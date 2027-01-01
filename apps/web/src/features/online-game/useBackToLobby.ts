import { useCallback, useState } from 'react';
import { useRoom } from '../../api-client';
import type { ClientErrorCode } from '../../api-client';

/** What `useBackToLobby` returns. */
export interface BackToLobby {
  /** True while the request waits for the server. */
  readonly busy: boolean;
  /** The server's refusal, as a code, or null. */
  readonly error: ClientErrorCode | null;
  /** Host only: asks the server to return the room to its lobby. Everyone then moves there. */
  readonly go: () => void;
}

/**
 * The host's "Back to lobby" action on the result screen.
 * @returns The busy flag, the last error and the action.
 * @throws If used outside `RoomProvider`.
 */
export function useBackToLobby(): BackToLobby {
  const room = useRoom();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ClientErrorCode | null>(null);

  const go = useCallback(() => {
    setError(null);
    setBusy(true);
    void room.backToLobby().then((result) => {
      setBusy(false);
      if (!result.ok) setError(result.code);
    });
  }, [room]);

  return { busy, error, go };
}
