import { useEffect, useState } from 'react';

const QUERY = '(prefers-reduced-motion: reduce)';

/**
 * Follows the operating-system "reduce motion" preference, live.
 * @returns True when the player asked for less motion.
 */
export function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState<boolean>(() => window.matchMedia?.(QUERY).matches ?? false);
  useEffect(() => {
    const query = window.matchMedia?.(QUERY);
    if (!query) return undefined;
    /**
     * Copies the new preference into state.
     * @returns Nothing.
     */
    function update(): void {
      setReduced(query.matches);
    }
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);
  return reduced;
}
