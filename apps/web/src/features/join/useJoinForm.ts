import { useCallback, useState } from 'react';
import type { ChangeEvent, FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { parsePlayerName, parseRoomCode } from '@splitz/shared';
import { useRoom } from '../../api-client';
import { loadJoinName, saveJoinName } from '../../storage';
import type { ClientErrorCode } from '../../api-client';
import { JOIN_CONFIG } from './config';

/** Which field an error belongs to, so it can be marked invalid. */
export type JoinField = 'code' | 'name';

/** Which of the screen's two intents is showing. */
export type JoinMode = 'join' | 'host';

/** What `useJoinForm` returns. */
export interface JoinForm {
  /** Join an existing room by code, or host a new one. */
  readonly mode: JoinMode;
  readonly setMode: (mode: JoinMode) => void;
  readonly code: string;
  readonly name: string;
  /** The error to show (as a code for the screen to translate), or null. */
  readonly error: { readonly code: ClientErrorCode; readonly field: JoinField | null } | null;
  /** Which action is waiting for the server, if any. */
  readonly busy: 'join' | 'create' | null;
  readonly onCodeChange: (event: ChangeEvent<HTMLInputElement>) => void;
  readonly onNameChange: (event: ChangeEvent<HTMLInputElement>) => void;
  /** Validates the current mode's fields, then joins or creates the room. Bound to the form's submit. */
  readonly onSubmit: (event: FormEvent) => void;
}

/**
 * Cleans what is typed into the code field: upper-case, no spaces, at most one code long.
 * @param raw - The field's text, or the code from an invite URL.
 * @returns The cleaned text (it may still be an invalid code; the server and `parseRoomCode` decide).
 */
export function cleanCodeInput(raw: string): string {
  return raw.toUpperCase().replace(/\s+/g, '').slice(0, JOIN_CONFIG.codeMaxLength);
}

/** Server errors that point at the code field; `invalid_name` points at the name field. */
const CODE_FIELD_ERRORS: readonly ClientErrorCode[] = ['invalid_code', 'room_not_found', 'room_full'];

/**
 * Works out which field an error code concerns.
 * @param code - The error code.
 * @returns The field, or null for errors about the connection or the request as a whole.
 */
function fieldOf(code: ClientErrorCode): JoinField | null {
  if (CODE_FIELD_ERRORS.includes(code)) return 'code';
  return code === 'invalid_name' ? 'name' : null;
}

/**
 * The Join Room screen's logic: field values, validation with the shared parsers, the join and
 * create calls, and navigation to the lobby on success.
 * @param initialCode - A code from the invite URL (`/room/CODE`), or an empty string.
 * @returns Field values, the current error, the busy state and the event handlers.
 */
export function useJoinForm(initialCode: string): JoinForm {
  const room = useRoom();
  const navigate = useNavigate();
  const [code, setCode] = useState(() => cleanCodeInput(initialCode));
  // The name is shared by both modes and remembered, so switching tabs never means retyping it.
  const [name, setName] = useState(loadJoinName);
  const [mode, setModeState] = useState<JoinMode>('join');
  const [error, setError] = useState<JoinForm['error']>(null);
  const [busy, setBusy] = useState<JoinForm['busy']>(null);

  const onCodeChange = useCallback((event: ChangeEvent<HTMLInputElement>) => {
    setCode(cleanCodeInput(event.target.value));
    setError(null);
  }, []);

  const onNameChange = useCallback((event: ChangeEvent<HTMLInputElement>) => {
    setName(event.target.value);
    setError(null);
  }, []);

  const setMode = useCallback((next: JoinMode) => {
    setModeState(next);
    setError(null);
  }, []);

  /**
   * Shows an error and marks the field it belongs to.
   * @param failure - The error code.
   * @returns Nothing.
   */
  function showError(failure: ClientErrorCode): void {
    setError({ code: failure, field: fieldOf(failure) });
  }

  const onJoin = useCallback(
    (event: FormEvent) => {
      event.preventDefault();
      if (busy) return;
      const cleanCode = parseRoomCode(code);
      if (!cleanCode) return setError({ code: 'invalid_code', field: 'code' });
      const cleanName = parsePlayerName(name);
      if (!cleanName) return setError({ code: 'invalid_name', field: 'name' });
      setError(null);
      setBusy('join');
      void room.joinRoom(cleanCode, cleanName).then((result) => {
        setBusy(null);
        if (result.ok) {
          saveJoinName(cleanName);
          navigate('/lobby');
        } else showError(result.code);
      });
    },
    [busy, code, name, room, navigate],
  );

  const onCreate = useCallback(() => {
    if (busy) return;
    const cleanName = parsePlayerName(name);
    if (!cleanName) return setError({ code: 'invalid_name', field: 'name' });
    setError(null);
    setBusy('create');
    void room.createRoom(cleanName).then((result) => {
      setBusy(null);
      if (result.ok) {
        saveJoinName(cleanName);
        navigate('/lobby');
      } else showError(result.code);
    });
  }, [busy, name, room, navigate]);

  const onSubmit = useCallback(
    (event: FormEvent) => {
      if (mode === 'host') {
        event.preventDefault();
        onCreate();
      } else onJoin(event);
    },
    [mode, onCreate, onJoin],
  );

  return { mode, setMode, code, name, error, busy, onCodeChange, onNameChange, onSubmit };
}
