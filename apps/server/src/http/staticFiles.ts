import { readFile, stat } from 'node:fs/promises';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { extname, join, normalize, resolve, sep } from 'node:path';

const MIME_TYPES: Readonly<Record<string, string>> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.wav': 'audio/wav',
  '.txt': 'text/plain; charset=utf-8',
  '.webmanifest': 'application/manifest+json',
};

/**
 * Finds the file to serve for a URL path, or null if it would leave the web folder.
 * @param root - Absolute path of the built web app.
 * @param urlPath - Path part of the request URL.
 * @returns An absolute path inside `root`, or null for a path-traversal attempt.
 */
export function resolveWebPath(root: string, urlPath: string): string | null {
  let decoded: string;
  try {
    decoded = decodeURIComponent(urlPath);
  } catch {
    return null;
  }
  if (decoded.includes('\0')) return null;
  const candidate = resolve(join(root, normalize(decoded)));
  return candidate === root || candidate.startsWith(root + sep) ? candidate : null;
}

/**
 * Tells whether a path is an existing regular file.
 * @param path - Absolute path.
 * @returns True for a file.
 */
async function isFile(path: string): Promise<boolean> {
  try {
    return (await stat(path)).isFile();
  } catch {
    return false;
  }
}

/**
 * Creates a request handler that serves the built web app. Unknown paths fall back to
 * `index.html` so client-side routes such as `/room/ABCDE` load the app.
 * @param webDist - Folder holding the build.
 * @returns A handler for `http.createServer`.
 */
export function createStaticHandler(webDist: string): (req: IncomingMessage, res: ServerResponse) => Promise<void> {
  const root = resolve(webDist);
  return async (req, res) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.writeHead(405, { Allow: 'GET, HEAD' }).end();
      return;
    }
    const urlPath = new URL(req.url ?? '/', 'http://localhost').pathname;
    const requested = resolveWebPath(root, urlPath);
    if (!requested) {
      res.writeHead(400).end();
      return;
    }
    let file = requested;
    if (!(await isFile(file))) file = join(root, 'index.html');
    if (!(await isFile(file))) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('Web build not found');
      return;
    }
    const body = await readFile(file);
    // Hashed build assets never change, so they can be cached hard; the HTML must stay fresh.
    const cache = file.includes(`${sep}assets${sep}`) ? 'public, max-age=31536000, immutable' : 'no-cache';
    res.writeHead(200, {
      'Content-Type': MIME_TYPES[extname(file)] ?? 'application/octet-stream',
      'Cache-Control': cache,
      'Content-Length': body.length,
    });
    res.end(req.method === 'HEAD' ? undefined : body);
  };
}
