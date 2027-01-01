import { ROOM_CONFIG } from '@splitz/shared';

/** Tunables of the Join Room screen. Limits come from the shared room config so they never drift. */
export const JOIN_CONFIG = {
  /** Room codes are this many characters. */
  codeMaxLength: ROOM_CONFIG.codeLength,
  /** Player names are at most this many characters. */
  nameMaxLength: ROOM_CONFIG.nameMaxLength,
} as const;
