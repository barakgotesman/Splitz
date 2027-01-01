import { aiTurn, createRng } from '@splitz/shared';
import type { Action } from '@splitz/shared';
import type { AiRequest, AiResponse } from './aiProtocol';

/**
 * Computes the action for a request with the shared engine. It is the one place the worker and the
 * tests share, so what the tests exercise is exactly what the worker runs.
 * @param request - What to compute.
 * @returns The next action.
 * @throws If the seat is not acting or has no legal move where one is needed.
 */
export function computeAiAction(request: AiRequest): Action {
  return aiTurn(request.match, request.player, request.difficulty, createRng(request.seed));
}

/**
 * Computes a reply for a request, turning a failure into an error reply instead of throwing.
 * @param request - What to compute.
 * @returns The reply to post back.
 */
export function answerAiRequest(request: AiRequest): AiResponse {
  try {
    return { id: request.id, ok: true, action: computeAiAction(request) };
  } catch (error) {
    return { id: request.id, ok: false, error: error instanceof Error ? error.message : 'AI failed' };
  }
}
