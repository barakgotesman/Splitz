/** Which side of the reading direction an element comes from. */
export type Side = 'start' | 'end';

/**
 * Reads the document direction.
 * @returns `rtl` in Hebrew, otherwise `ltr`.
 */
export function documentDir(): 'ltr' | 'rtl' {
  if (typeof document === 'undefined') return 'ltr';
  return document.documentElement.dir === 'rtl' ? 'rtl' : 'ltr';
}

/**
 * Turns a logical side into a horizontal offset: a "start" slide comes from the reading-start side
 * (left in English, right in Hebrew). Only the motion is mirrored; the game board never is.
 * @param side - The side the element comes from.
 * @param distance - How far away it starts, in px (positive).
 * @param dir - The reading direction; defaults to the document's.
 * @returns A signed x offset in px: negative is left.
 */
export function slideOffset(side: Side, distance: number, dir: 'ltr' | 'rtl' = documentDir()): number {
  const toLeft = (side === 'start') === (dir === 'ltr');
  return toLeft ? -distance : distance;
}
