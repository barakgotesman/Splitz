/** Tunables of the online client. */
export const CLIENT_CONFIG = {
  /** How long to wait for the server to answer an event before giving up. */
  ackTimeoutMs: 10_000,
  /** How long one connection attempt may take before it counts as failed. */
  connectTimeoutMs: 8_000,
} as const;

/**
 * Picks the server URL: `VITE_SERVER_URL` when set (production, Vercel to Railway), else the page's
 * own origin (the server serves the web app, so there is no CORS).
 * @param env - The build-time variables (`import.meta.env`).
 * @returns The URL, or an empty string for the page's own origin.
 */
export function resolveServerUrl(env: Readonly<Record<string, unknown>>): string {
  const url = env['VITE_SERVER_URL'];
  return typeof url === 'string' ? url.trim() : '';
}
