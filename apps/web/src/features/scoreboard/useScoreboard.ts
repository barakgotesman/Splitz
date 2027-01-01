import { useCallback, useMemo, useState } from 'react';
import { useI18n } from '../../i18n';
import { clearScoreboard, loadScoreboard } from '../../storage';
import type { Scoreboard } from '../../storage';
import { buildScoreboardView } from './viewModel';
import type { ScoreboardView } from './viewModel';

/** What `useScoreboard` returns. */
export interface ScoreboardController {
  readonly view: ScoreboardView;
  /** Deletes every saved result and shows the empty state. */
  readonly clear: () => void;
}

/**
 * Loads the saved scoreboard once, builds its view for the current language and offers a clear action.
 * @returns The view and the clear action.
 */
export function useScoreboard(): ScoreboardController {
  const { t, lang } = useI18n();
  const [board, setBoard] = useState<Scoreboard>(() => loadScoreboard());
  const view = useMemo(() => buildScoreboardView(board, t, lang), [board, t, lang]);

  const clear = useCallback(() => {
    clearScoreboard();
    setBoard(loadScoreboard());
  }, []);

  return { view, clear };
}
