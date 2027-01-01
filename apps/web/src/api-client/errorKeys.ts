import type { TranslationKey } from '../i18n';
import type { ClientErrorCode } from './types';

/** Locale key of the message for every error code the online client can return. */
export const ONLINE_ERROR_KEYS: Readonly<Record<ClientErrorCode, TranslationKey>> = {
  room_not_found: 'online.error.room_not_found',
  room_full: 'online.error.room_full',
  invalid_code: 'online.error.invalid_code',
  invalid_name: 'online.error.invalid_name',
  unknown_token: 'online.error.unknown_token',
  not_host: 'online.error.not_host',
  need_two_players: 'online.error.need_two_players',
  wrong_phase: 'online.error.wrong_phase',
  invalid_settings: 'online.error.invalid_settings',
  invalid_action: 'online.error.invalid_action',
  invalid_emote: 'online.error.invalid_emote',
  emote_too_fast: 'online.error.emote_too_fast',
  blob_taken: 'online.error.blob_taken',
  invalid_request: 'online.error.invalid_request',
  connection_failed: 'online.error.connection_failed',
  timeout: 'online.error.timeout',
  bad_response: 'online.error.bad_response',
};
