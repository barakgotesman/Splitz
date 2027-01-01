import { z } from 'zod';
import { readJson, removeKey, writeJson } from './storage';

const SESSION_KEY = 'splitz.room.session';
const SESSION_VERSION = 1;

/** The seat this tab holds in an online room. The token is what the server matches on resume. */
export interface RoomSession {
  readonly token: string;
  readonly code: string;
}

const sessionSchema = z.object({
  version: z.literal(SESSION_VERSION),
  token: z.string().min(1).max(128),
  code: z.string().min(1).max(16),
});

/**
 * Loads the seat token kept for this tab. It lives in sessionStorage so it dies with the tab.
 * @returns The stored seat, or null when none (or unreadable data) is stored.
 */
export function loadRoomSession(): RoomSession | null {
  const stored = readJson('session', SESSION_KEY, sessionSchema, null);
  return stored ? { token: stored.token, code: stored.code } : null;
}

/**
 * Remembers the seat so a reconnect or reload can resume it within the grace period.
 * @param session - Token and room code to keep.
 * @returns Nothing.
 */
export function saveRoomSession(session: RoomSession): void {
  writeJson('session', SESSION_KEY, { version: SESSION_VERSION, ...session });
}

/**
 * Forgets the seat (after leaving, a closed room or a rejected token).
 * @returns Nothing.
 */
export function clearRoomSession(): void {
  removeKey('session', SESSION_KEY);
}
