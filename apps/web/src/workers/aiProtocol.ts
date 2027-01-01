import type { Action, Difficulty, Match, Player } from '@splitz/shared';

/** Asks the AI for the next action of one seat. The match is plain data, so it can be posted to a worker. */
export interface AiRequest {
  /** Echoed back so a reply can be matched to its request. */
  readonly id: number;
  readonly match: Match;
  readonly player: Player;
  readonly difficulty: Difficulty;
  /** Seed of the random source, so a request is reproducible. */
  readonly seed: number;
}

/** The worker's reply: an action, or the reason it failed. */
export type AiResponse =
  | { readonly id: number; readonly ok: true; readonly action: Action }
  | { readonly id: number; readonly ok: false; readonly error: string };

/**
 * Something that can compute the computer's next action: the web worker in the app, a fake in tests.
 * One call returns one action; the caller loops while the seat is still acting.
 */
export interface AiEngine {
  /**
   * Computes the next action.
   * @param request - The request without an id (the engine assigns it).
   * @returns The action.
   * @throws If the engine fails or is disposed.
   */
  readonly choose: (request: Omit<AiRequest, 'id'>) => Promise<Action>;
  /** Stops the engine and rejects pending requests. */
  readonly dispose: () => void;
}
