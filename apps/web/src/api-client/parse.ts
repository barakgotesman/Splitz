import { z } from 'zod';
import { BLOB_IDS, BOARD_IDS, EMOTE_IDS, MODIFIER_IDS, settingsSchema } from '@splitz/shared';
import type { BlobId, MatchView, RoomErrorCode, RoomSnapshot } from '@splitz/shared';
import type { EmoteEvent } from './types';

const ROOM_ERROR_CODES: readonly RoomErrorCode[] = [
  'room_not_found',
  'room_full',
  'invalid_code',
  'invalid_name',
  'unknown_token',
  'not_host',
  'need_two_players',
  'wrong_phase',
  'invalid_settings',
  'invalid_action',
  'invalid_emote',
  'emote_too_fast',
  'blob_taken',
  'invalid_request',
];

const playerSchema = z.enum(['p1', 'p2']);

/**
 * The snapshot envelope is checked field by field. The match view is only checked to be an object:
 * its shape is owned by the shared engine, and the server already built it with the same types.
 */
const snapshotSchema = z.object({
  code: z.string().min(1).max(16),
  phase: z.enum(['lobby', 'playing', 'finished']),
  settings: settingsSchema,
  players: z.array(
    z.object({
      player: playerSchema,
      name: z.string(),
      connected: z.boolean(),
      isHost: z.boolean(),
      // Missing on a server that predates blobs; filled in by `normalizeSnapshot`.
      blob: z.enum(BLOB_IDS).optional(),
    }),
  ),
  you: z.object({ player: playerSchema, isHost: z.boolean() }),
  view: z.custom<MatchView>((v) => typeof v === 'object' && v !== null).nullable(),
  result: z
    .object({
      winner: z.union([playerSchema, z.literal('draw')]),
      reason: z.enum(['normal', 'forfeit', 'timeout']),
      leaver: z.object({ player: playerSchema, name: z.string() }).nullable().optional(),
    })
    .nullable(),
  resolved: z.object({ board: z.enum(BOARD_IDS), modifier: z.enum(MODIFIER_IDS) }).nullable().optional(),
});

type RawSnapshot = z.infer<typeof snapshotSchema>;

/** The characters the first two seats get when the server does not say (the old fixed assignment). */
const DEFAULT_BLOB: Readonly<Record<'p1' | 'p2', BlobId>> = { p1: 'goop', p2: 'poppy' };

/**
 * Fills in what a server from before the blob update does not send, so the app works against both.
 * @param raw - A snapshot that passed validation.
 * @returns A complete snapshot: default blobs by seat, no leaver and no resolved settings.
 */
function normalizeSnapshot(raw: RawSnapshot): RoomSnapshot {
  return {
    ...raw,
    players: raw.players.map((p) => ({ ...p, blob: p.blob ?? DEFAULT_BLOB[p.player] })),
    result: raw.result ? { ...raw.result, leaver: raw.result.leaver ?? null } : null,
    resolved: raw.resolved ?? null,
  } as RoomSnapshot;
}

/**
 * Tells whether a raw snapshot came from a server that does not know about blobs.
 * @param value - Untrusted `room:snapshot` payload or the snapshot inside an ack.
 * @returns True when a player entry has no `blob`.
 */
export function isLegacySnapshot(value: unknown): boolean {
  const parsed = snapshotSchema.safeParse(value);
  return parsed.success && parsed.data.players.some((p) => p.blob === undefined);
}

const okSchema = z.object({ ok: z.literal(true) });
const failSchema = z.object({
  ok: z.literal(false),
  code: z.custom<RoomErrorCode>((v) => typeof v === 'string' && (ROOM_ERROR_CODES as readonly string[]).includes(v)),
});
const seatSchema = okSchema.extend({ token: z.string().min(1).max(128), snapshot: snapshotSchema });
const emoteSchema = z.object({ from: playerSchema, emote: z.enum(EMOTE_IDS) });

/** A parsed ack reply: plain success, a seat (create, join, resume), or a server error code. */
export type ParsedAck =
  | { readonly kind: 'ok' }
  | { readonly kind: 'seat'; readonly token: string; readonly snapshot: RoomSnapshot }
  | { readonly kind: 'error'; readonly code: RoomErrorCode }
  | { readonly kind: 'invalid' };

/**
 * Validates a server ack reply.
 * @param reply - Untrusted value the server passed to the ack callback.
 * @param expectSeat - True for create, join and resume, whose success must carry a token and snapshot.
 * @returns The parsed reply; `invalid` when it matches nothing we know.
 */
export function parseAck(reply: unknown, expectSeat: boolean): ParsedAck {
  const failed = failSchema.safeParse(reply);
  if (failed.success) return { kind: 'error', code: failed.data.code };
  if (expectSeat) {
    const seat = seatSchema.safeParse(reply);
    return seat.success ? { kind: 'seat', token: seat.data.token, snapshot: normalizeSnapshot(seat.data.snapshot) } : { kind: 'invalid' };
  }
  return okSchema.safeParse(reply).success ? { kind: 'ok' } : { kind: 'invalid' };
}

/**
 * Validates a pushed snapshot.
 * @param value - Untrusted `room:snapshot` payload.
 * @returns The snapshot, or null when it is malformed.
 */
export function parseSnapshot(value: unknown): RoomSnapshot | null {
  const parsed = snapshotSchema.safeParse(value);
  return parsed.success ? normalizeSnapshot(parsed.data) : null;
}

/**
 * Validates a pushed emote.
 * @param value - Untrusted `emote:received` payload.
 * @returns The emote event, or null when it is malformed.
 */
export function parseEmote(value: unknown): EmoteEvent | null {
  const parsed = emoteSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
}
