/** Settings read from the environment. */
export interface Env {
  /** Port to listen on. Railway sets `PORT`; 0 asks the OS for a free one (used by tests). */
  readonly port: number;
  /** Folder holding the built web app, served as static files. */
  readonly webDist: string;
}

/**
 * Reads and checks the environment. It fails fast: a bad value stops the server at
 * startup instead of surfacing later as a confusing error.
 * @param source - Environment variables, usually `process.env`.
 * @returns The validated settings.
 * @throws If `PORT` is not an integer from 0 to 65535.
 */
export function loadEnv(source: Readonly<Record<string, string | undefined>>): Env {
  const rawPort = source['PORT'] ?? '3000';
  const port = Number(rawPort);
  if (!/^\d+$/.test(rawPort) || !Number.isInteger(port) || port > 65535) {
    throw new Error(`Invalid PORT "${rawPort}": expected an integer from 0 to 65535`);
  }
  return { port, webDist: source['WEB_DIST'] ?? 'apps/web/dist' };
}
