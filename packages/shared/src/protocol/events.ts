import { z } from 'zod';
import { BLOB_IDS, BOARD_SIZE, EMOTE_IDS } from '../config';
import { BOARD_IDS } from '../engine/boards';
import type { Action, ModifierId } from '../engine/modifiers/match';
import { MODIFIER_IDS } from '../engine/modifiers/match';
import type { BoardId } from '../engine/types';
import type { BlobId, EmoteId } from '../config';
import type { RoomErrorCode, RoomSettings, RoomSnapshot } from './snapshot';

const coordSchema = z.strictObject({
  row: z.number().int().min(0).max(BOARD_SIZE - 1),
  col: z.number().int().min(0).max(BOARD_SIZE - 1),
});

const boardIdSchema = z.custom<BoardId>((v) => typeof v === 'string' && (BOARD_IDS as readonly string[]).includes(v));
const modifierIdSchema = z.custom<ModifierId>(
  (v) => typeof v === 'string' && (MODIFIER_IDS as readonly string[]).includes(v),
);

/** A player's action: move, card or pass. Strict, so unknown fields are rejected. */
export const actionSchema: z.ZodType<Action> = z.discriminatedUnion('type', [
  z.strictObject({ type: z.literal('move'), move: z.strictObject({ from: coordSchema, to: coordSchema }) }),
  z.strictObject({
    type: z.literal('card'),
    play: z.discriminatedUnion('card', [
      z.strictObject({ card: z.literal('shield'), at: coordSchema }),
      z.strictObject({ card: z.literal('block'), at: coordSchema }),
      z.strictObject({ card: z.literal('double') }),
    ]),
  }),
  z.strictObject({ type: z.literal('pass') }),
]);

/** Lobby settings sent by the host. */
export const settingsSchema: z.ZodType<RoomSettings> = z.strictObject({
  board: z.union([z.literal('random'), boardIdSchema]),
  modifier: z.union([z.literal('random'), modifierIdSchema]),
});

const blobField = z.enum(BLOB_IDS);

const nameField = z.string().max(64);

/** Payload schemas for every event a client may send. The server validates each one before use. */
export const clientPayloads = {
  'room:create': z.strictObject({ name: nameField, blob: blobField.optional() }),
  'room:join': z.strictObject({ code: z.string().max(16), name: nameField, blob: blobField.optional() }),
  'room:resume': z.strictObject({ token: z.string().min(1).max(128) }),
  'room:leave': z.strictObject({}),
  'room:settings': settingsSchema,
  'room:blob': z.strictObject({ blob: blobField }),
  'room:start': z.strictObject({}),
  'room:back-to-lobby': z.strictObject({}),
  'game:action': z.strictObject({ action: actionSchema }),
  'emote:send': z.strictObject({ emote: z.enum(EMOTE_IDS) }),
} as const;

/** Name of an event a client may send. */
export type ClientEventName = keyof typeof clientPayloads;

/** Result of an event: success with data, or a failure code (never display text). */
export type Ack<T = Record<string, never>> = ({ readonly ok: true } & T) | { readonly ok: false; readonly code: RoomErrorCode };

/** Ack data for create, join and resume: the seat token to keep in sessionStorage. */
export interface SeatAck {
  readonly token: string;
  readonly snapshot: RoomSnapshot;
}

/** Socket.IO typing for events the client sends. Each takes a payload and an ack callback. */
export interface ClientToServerEvents {
  'room:create': (payload: z.infer<(typeof clientPayloads)['room:create']>, ack: (r: Ack<SeatAck>) => void) => void;
  'room:join': (payload: z.infer<(typeof clientPayloads)['room:join']>, ack: (r: Ack<SeatAck>) => void) => void;
  'room:resume': (payload: z.infer<(typeof clientPayloads)['room:resume']>, ack: (r: Ack<SeatAck>) => void) => void;
  'room:leave': (payload: Record<string, never>, ack: (r: Ack) => void) => void;
  'room:settings': (payload: RoomSettings, ack: (r: Ack) => void) => void;
  'room:blob': (payload: { blob: BlobId }, ack: (r: Ack) => void) => void;
  'room:start': (payload: Record<string, never>, ack: (r: Ack) => void) => void;
  'room:back-to-lobby': (payload: Record<string, never>, ack: (r: Ack) => void) => void;
  'game:action': (payload: { action: Action }, ack: (r: Ack) => void) => void;
  'emote:send': (payload: { emote: EmoteId }, ack: (r: Ack) => void) => void;
}

/** Socket.IO typing for events the server sends. */
export interface ServerToClientEvents {
  /** A fresh snapshot for this seat, sent after anything in the room changes. */
  'room:snapshot': (snapshot: RoomSnapshot) => void;
  /** Someone in the room sent an emote. */
  'emote:received': (emote: { from: 'p1' | 'p2'; emote: EmoteId }) => void;
  /** The room no longer exists (expired or everyone left). */
  'room:closed': () => void;
}

/**
 * Validates an incoming payload.
 * @param event - The event name.
 * @param payload - Untrusted data from the socket.
 * @returns The parsed payload, or null when it is invalid.
 */
export function parseClientPayload<E extends ClientEventName>(
  event: E,
  payload: unknown,
): z.infer<(typeof clientPayloads)[E]> | null {
  const result = clientPayloads[event].safeParse(payload);
  return result.success ? (result.data as z.infer<(typeof clientPayloads)[E]>) : null;
}
