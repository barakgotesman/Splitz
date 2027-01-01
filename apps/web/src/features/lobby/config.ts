import { EMOTE_IDS, ROOM_CONFIG } from '@splitz/shared';
import type { EmoteId, Player } from '@splitz/shared';
import type { TranslationKey } from '../../i18n';
import type { BlobId } from '../../storage';

/** Tunables and lookup tables of the Lobby and the online emotes, defined once. */
export const LOBBY_CONFIG = {
  /** The client waits this long after sending an emote before it offers the next one (the server enforces the same). */
  emoteCooldownMs: ROOM_CONFIG.emoteCooldownMs,
  /** How long a received emote stays on screen. */
  emoteShowMs: 3000,
  /** At most this many received emotes are shown at once. */
  emoteMaxShown: 3,
  /** How long "LINK COPIED!" stays on the button. */
  copiedMs: 1800,
  /** Seats in a room. */
  seats: 2,
  routes: { home: '/', join: '/join', lobby: '/lobby', game: '/game/online' },
} as const;

/** Online matches have no blob picker: the seat decides the blob so both players see the same colors. */
export const SEAT_BLOBS: Readonly<Record<Player, BlobId>> = { p1: 'goop', p2: 'poppy' };

/** The fixed emotes in display order. */
export const EMOTES: readonly EmoteId[] = EMOTE_IDS;

/** Locale key of each emote's label. */
export const EMOTE_KEYS: Readonly<Record<EmoteId, TranslationKey>> = {
  gg: 'lobby.emote.gg',
  wow: 'lobby.emote.wow',
  oops: 'lobby.emote.oops',
  nice: 'lobby.emote.nice',
  hurry: 'lobby.emote.hurry',
  hello: 'lobby.emote.hello',
};

/** Material Symbols icon of each emote. */
export const EMOTE_ICONS: Readonly<Record<EmoteId, string>> = {
  gg: 'handshake',
  wow: 'sentiment_excited',
  oops: 'sentiment_sad',
  nice: 'thumb_up',
  hurry: 'hourglass_top',
  hello: 'waving_hand',
};
