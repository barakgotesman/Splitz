import { useEffect, useState, useSyncExternalStore } from 'react';

const QUERY = '(prefers-reduced-motion: reduce)';

/**
 * Subscribes to the reduced-motion media query.
 * @param onChange - Called when the preference changes.
 * @returns An unsubscribe function.
 */
function subscribe(onChange: () => void): () => void {
  if (typeof window.matchMedia !== 'function') return () => undefined;
  const list = window.matchMedia(QUERY);
  list.addEventListener('change', onChange);
  return () => list.removeEventListener('change', onChange);
}

/**
 * Reads the current reduced-motion preference.
 * @returns True when the user prefers reduced motion.
 */
function getSnapshot(): boolean {
  return typeof window.matchMedia === 'function' && window.matchMedia(QUERY).matches;
}

/**
 * Tells whether the user asked the system for less motion.
 * @returns True when animations should be replaced by stills.
 */
export function usePrefersReducedMotion(): boolean {
  return useSyncExternalStore(subscribe, getSnapshot, () => false);
}

/**
 * Steps an index through `count` frames on a timer, looping forever.
 * @param count - Number of frames.
 * @param intervalMs - Time each frame stays.
 * @param enabled - When false the index stays at 0 and no timer runs.
 * @returns The current frame index.
 */
export function useFrameCycle(count: number, intervalMs: number, enabled: boolean): number {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (!enabled || count < 2) return undefined;
    const id = window.setInterval(() => setIndex((i) => (i + 1) % count), intervalMs);
    return () => window.clearInterval(id);
  }, [count, intervalMs, enabled]);

  return enabled ? index % Math.max(count, 1) : 0;
}
