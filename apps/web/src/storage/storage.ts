import type { ZodType } from 'zod';

/** Which browser store to use. `local` survives restarts, `session` lasts one tab. */
export type StoreKind = 'local' | 'session';

/**
 * Picks the browser store, or null when it is blocked (private mode, cleared site data).
 * @param kind - Store to use.
 * @returns The Storage object, or null.
 */
function getStore(kind: StoreKind): Storage | null {
  try {
    return kind === 'local' ? window.localStorage : window.sessionStorage;
  } catch {
    return null;
  }
}

/**
 * Reads and validates a JSON value. Corrupt or missing data gives the fallback and never throws,
 * so one bad entry cannot crash the app.
 * @param kind - Store to read from.
 * @param key - Storage key.
 * @param schema - Zod schema the stored value must satisfy.
 * @param fallback - Value returned when nothing valid is stored.
 * @returns The stored value, or the fallback.
 */
export function readJson<T, F>(kind: StoreKind, key: string, schema: ZodType<T>, fallback: F): T | F {
  try {
    const raw = getStore(kind)?.getItem(key);
    if (raw == null) return fallback;
    const parsed = schema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : fallback;
  } catch {
    return fallback;
  }
}

/**
 * Writes a JSON value. Failures (quota, blocked storage) are ignored: persistence is a convenience.
 * @param kind - Store to write to.
 * @param key - Storage key.
 * @param value - Serialisable value.
 * @returns Nothing.
 */
export function writeJson(kind: StoreKind, key: string, value: unknown): void {
  try {
    getStore(kind)?.setItem(key, JSON.stringify(value));
  } catch {
    /* ignored on purpose */
  }
}

/**
 * Removes a stored entry.
 * @param kind - Store to remove from.
 * @param key - Storage key.
 * @returns Nothing.
 */
export function removeKey(kind: StoreKind, key: string): void {
  try {
    getStore(kind)?.removeItem(key);
  } catch {
    /* ignored on purpose */
  }
}
