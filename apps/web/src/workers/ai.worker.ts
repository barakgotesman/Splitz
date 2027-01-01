/// <reference lib="webworker" />
import type { AiRequest } from './aiProtocol';
import { answerAiRequest } from './aiRequest';

/**
 * Worker entry: computes the computer's move off the main thread so the UI never freezes,
 * even on Hard where the search may take a full second.
 * @param event - The request message.
 */
self.onmessage = (event: MessageEvent<AiRequest>): void => {
  self.postMessage(answerAiRequest(event.data));
};
