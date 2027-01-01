import { ROOM_CONFIG } from '../config';
import type { Rng } from '../engine/rng';

/**
 * Generates a room code from the no-lookalike alphabet.
 * @param rng - Random source.
 * @returns A code of `ROOM_CONFIG.codeLength` characters.
 */
export function generateRoomCode(rng: Rng): string {
  const { codeAlphabet, codeLength } = ROOM_CONFIG;
  let code = '';
  for (let i = 0; i < codeLength; i++) code += codeAlphabet[Math.floor(rng.next() * codeAlphabet.length)];
  return code;
}

/**
 * Cleans user input into a room code: trims, upper-cases and maps the lookalikes a
 * person might type (0 to O and 1 to I are not in the alphabet, so they are rejected
 * rather than guessed).
 * @param input - Raw text from a field or an invite URL.
 * @returns The normalised code, or null when it is not a valid code.
 */
export function parseRoomCode(input: string): string | null {
  const code = input.trim().toUpperCase();
  if (code.length !== ROOM_CONFIG.codeLength) return null;
  return [...code].every((ch) => ROOM_CONFIG.codeAlphabet.includes(ch)) ? code : null;
}

/**
 * Checks and cleans a player name. Names are rendered as text only, never as markup.
 * @param input - Raw name.
 * @returns The trimmed name, or null when empty or longer than the limit.
 */
export function parsePlayerName(input: string): string | null {
  const name = input.trim().replace(/\s+/g, ' ');
  const length = [...name].length;
  return length >= ROOM_CONFIG.nameMinLength && length <= ROOM_CONFIG.nameMaxLength ? name : null;
}
