import { z } from 'zod';
import { ROOM_CONFIG } from '@splitz/shared';
import { readJson, writeJson } from './storage';

const JOIN_NAME_KEY = 'splitz.join.name';
const JOIN_NAME_VERSION = 1;

const joinNameSchema = z.object({
  version: z.literal(JOIN_NAME_VERSION),
  name: z.string().max(ROOM_CONFIG.nameMaxLength),
});

/**
 * Loads the name last used to host or join an online room.
 * @returns The saved name, or an empty string when none (or unreadable data) is stored.
 */
export function loadJoinName(): string {
  return readJson('local', JOIN_NAME_KEY, joinNameSchema, null)?.name ?? '';
}

/**
 * Remembers the name used online, so the player does not retype it next time.
 * @param name - A valid, trimmed player name.
 * @returns Nothing.
 */
export function saveJoinName(name: string): void {
  writeJson('local', JOIN_NAME_KEY, { version: JOIN_NAME_VERSION, name });
}
