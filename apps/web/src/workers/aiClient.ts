import type { Action } from '@splitz/shared';
import type { AiEngine, AiRequest, AiResponse } from './aiProtocol';

/** A request waiting for its reply. */
interface Pending {
  readonly resolve: (action: Action) => void;
  readonly reject: (error: Error) => void;
}

/**
 * Starts the AI web worker and wraps it as an {@link AiEngine}.
 * The worker is created lazily on the first request, so screens that never play the computer pay nothing.
 * @returns The engine. Call `dispose` on unmount to terminate the worker.
 */
export function createWorkerAiEngine(): AiEngine {
  let worker: Worker | null = null;
  let nextId = 1;
  const pending = new Map<number, Pending>();

  /**
   * Gets the worker, starting it on first use and routing its replies to the waiting promises.
   * @returns The running worker.
   */
  function ensureWorker(): Worker {
    if (worker) return worker;
    const created = new Worker(new URL('./ai.worker.ts', import.meta.url), { type: 'module' });
    created.onmessage = (event: MessageEvent<AiResponse>) => {
      const reply = event.data;
      const waiting = pending.get(reply.id);
      if (!waiting) return;
      pending.delete(reply.id);
      if (reply.ok) waiting.resolve(reply.action);
      else waiting.reject(new Error(reply.error));
    };
    created.onerror = () => {
      for (const waiting of pending.values()) waiting.reject(new Error('AI worker crashed'));
      pending.clear();
    };
    worker = created;
    return created;
  }

  return {
    choose(request): Promise<Action> {
      return new Promise<Action>((resolve, reject) => {
        const id = nextId++;
        pending.set(id, { resolve, reject });
        const message: AiRequest = { ...request, id };
        ensureWorker().postMessage(message);
      });
    },
    dispose(): void {
      for (const waiting of pending.values()) waiting.reject(new Error('AI engine disposed'));
      pending.clear();
      worker?.terminate();
      worker = null;
    },
  };
}
