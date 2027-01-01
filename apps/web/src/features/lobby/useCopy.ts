import { useCallback, useEffect, useRef, useState } from 'react';
import { LOBBY_CONFIG } from './config';
import { copyText } from './invite';

/** Result of the last copy: nothing yet, done, or failed (the text is then shown to copy by hand). */
export type CopyStatus = 'idle' | 'copied' | 'failed';

/** What `useCopy` returns. */
export interface CopyControl {
  readonly status: CopyStatus;
  /** Copies the text and sets the status; it returns to `idle` after a moment when it worked. */
  readonly copy: (text: string) => void;
}

/**
 * Copy-to-clipboard with a short confirmation state for one button.
 * @returns The status and the copy function.
 */
export function useCopy(): CopyControl {
  const [status, setStatus] = useState<CopyStatus>('idle');
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  const copy = useCallback((text: string) => {
    void copyText(text).then((ok) => {
      if (timer.current) clearTimeout(timer.current);
      setStatus(ok ? 'copied' : 'failed');
      if (ok) timer.current = setTimeout(() => setStatus('idle'), LOBBY_CONFIG.copiedMs);
    });
  }, []);

  return { status, copy };
}
