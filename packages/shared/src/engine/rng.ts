/** Source of randomness. Always injected so the engine stays deterministic. */
export interface Rng {
  /** @returns A float in [0, 1). */
  next(): number;
}

/**
 * Creates a seeded mulberry32 generator.
 * @param seed - Any 32-bit integer; equal seeds give equal sequences.
 * @returns A deterministic {@link Rng}.
 */
export function createRng(seed: number): Rng {
  let state = seed >>> 0;
  return {
    next(): number {
      state = (state + 0x6d2b79f5) >>> 0;
      let t = state;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
  };
}

/**
 * Picks one element uniformly.
 * @param items - Non-empty list to pick from.
 * @param rng - Random source.
 * @returns A random element of `items`.
 * @throws If `items` is empty.
 */
export function pickRandom<T>(items: readonly T[], rng: Rng): T {
  const item = items[Math.floor(rng.next() * items.length)];
  if (item === undefined) throw new Error('pickRandom: empty list');
  return item;
}
