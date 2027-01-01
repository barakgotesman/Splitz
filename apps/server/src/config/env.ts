/** Settings read from the environment. */
export interface Env {
  /** Port to listen on. Railway sets `PORT`; 0 asks the OS for a free one (used by tests). */
  readonly port: number;
  /** Folder holding the built web app, served as static files. */
  readonly webDist: string;
  /**
   * Browser origins allowed to open the socket when the web app is hosted elsewhere
   * (for example on Vercel). Empty means same-origin only, with no CORS headers.
   */
  readonly webOrigins: readonly string[];
}

/**
 * Reads and checks the environment. It fails fast: a bad value stops the server at
 * startup instead of surfacing later as a confusing error.
 * @param source - Environment variables, usually `process.env`.
 * @returns The validated settings.
 * @throws If `PORT` is not an integer from 0 to 65535, or `WEB_ORIGIN` holds something that is
 * not an http(s) origin.
 */
export function loadEnv(source: Readonly<Record<string, string | undefined>>): Env {
  const rawPort = source['PORT'] ?? '3000';
  const port = Number(rawPort);
  if (!/^\d+$/.test(rawPort) || !Number.isInteger(port) || port > 65535) {
    throw new Error(`Invalid PORT "${rawPort}": expected an integer from 0 to 65535`);
  }
  const webOrigins = (source['WEB_ORIGIN'] ?? '')
    .split(',')
    .map((value) => value.trim())
    .filter((value) => value !== '')
    .map(parseOrigin);
  return { port, webDist: source['WEB_DIST'] ?? 'apps/web/dist', webOrigins };
}

/**
 * Checks that a value is a plain http(s) origin and normalises it (no path, no trailing slash).
 * @param value - One entry of `WEB_ORIGIN`.
 * @returns The origin, for example `https://splitz.vercel.app`.
 * @throws If the value is not a valid http or https origin.
 */
function parseOrigin(value: string): string {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new Error(`Invalid WEB_ORIGIN entry "${value}": expected an origin like https://example.com`);
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') {
    throw new Error(`Invalid WEB_ORIGIN entry "${value}": only http and https are allowed`);
  }
  return url.origin;
}
