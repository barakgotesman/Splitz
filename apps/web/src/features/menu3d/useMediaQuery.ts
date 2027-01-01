import { useEffect, useState } from 'react';

/**
 * Follows a CSS media query live.
 * @param query - The media query, for example "(forced-colors: active)".
 * @returns True while it matches (false where matchMedia does not exist).
 */
export function useMediaQuery(query: string): boolean {
  const [matches, setMatches] = useState<boolean>(() => window.matchMedia?.(query).matches ?? false);
  useEffect(() => {
    const list = window.matchMedia?.(query);
    if (!list) return undefined;
    /**
     * Copies the new match result into state.
     * @returns Nothing.
     */
    function update(): void {
      setMatches(list.matches);
    }
    update();
    list.addEventListener('change', update);
    return () => list.removeEventListener('change', update);
  }, [query]);
  return matches;
}
