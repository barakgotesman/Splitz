/**
 * Works out which tab a key press moves to, following the WAI-ARIA tabs pattern.
 * Arrow keys follow the reading direction: in right-to-left pages the right arrow goes back.
 * @param key - The `KeyboardEvent.key` value.
 * @param current - Index of the focused tab.
 * @param count - How many tabs there are.
 * @param rtl - Whether the page reads right to left.
 * @returns The index to move to, or null when the key does not move between tabs.
 */
export function nextTabIndex(key: string, current: number, count: number, rtl: boolean): number | null {
  if (key === 'Home') return 0;
  if (key === 'End') return count - 1;
  if (key !== 'ArrowLeft' && key !== 'ArrowRight') return null;
  const forward = (key === 'ArrowRight') !== rtl;
  return (current + (forward ? 1 : -1) + count) % count;
}
