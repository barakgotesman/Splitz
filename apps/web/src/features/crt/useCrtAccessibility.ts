import { useEffect, useState } from 'react';

/** Media queries that change how the effect is drawn. */
const QUERIES = {
  reducedMotion: '(prefers-reduced-motion: reduce)',
  moreContrast: '(prefers-contrast: more)',
  forcedColors: '(forced-colors: active)',
} as const;

/** What the user's system asks for. */
export interface CrtAccessibility {
  /** Only static layers may be shown. */
  readonly reducedMotion: boolean;
  /** The overlay must be off entirely (more contrast or forced colors). */
  readonly suppressed: boolean;
}

/**
 * Reads the current value of the media queries, tolerating environments without `matchMedia`.
 * @returns The accessibility preferences right now.
 */
function read(): CrtAccessibility {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return { reducedMotion: false, suppressed: false };
  }
  /**
   * @param q - Media query.
   * @returns Whether it matches.
   */
  const matches = (q: string): boolean => window.matchMedia(q).matches;
  return {
    reducedMotion: matches(QUERIES.reducedMotion),
    suppressed: matches(QUERIES.moreContrast) || matches(QUERIES.forcedColors),
  };
}

/**
 * Tracks reduced-motion, more-contrast and forced-colors preferences live.
 * @returns The current accessibility preferences.
 */
export function useCrtAccessibility(): CrtAccessibility {
  const [state, setState] = useState<CrtAccessibility>(read);
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return undefined;
    const lists = Object.values(QUERIES).map((q) => window.matchMedia(q));
    /** Re-reads every query after a change. */
    const update = (): void => setState(read());
    lists.forEach((l) => l.addEventListener?.('change', update));
    return () => lists.forEach((l) => l.removeEventListener?.('change', update));
  }, []);
  return state;
}
