import { randomBytes, randomInt } from 'node:crypto';
import { createServer } from 'node:http';
import type { Server as HttpServer } from 'node:http';
import type { ClientToServerEvents, Rng, ServerToClientEvents } from '@splitz/shared';
import { Server } from 'socket.io';
import type { Env } from './config/env';
import { createStaticHandler } from './http/staticFiles';
import { RoomService } from './services/rooms';
import type { RoomDeps } from './services/rooms';
import { attachSocketHandlers } from './sockets/handlers';

/** How often idle rooms and dropped seats are checked. */
const TICK_MS = 1000;

/** Running server handles, for tests and for shutdown. */
export interface App {
  readonly http: HttpServer;
  /** Port actually bound (useful when `PORT=0`). */
  readonly port: number;
  /** Stops the timer, the sockets and the listener. */
  close: () => Promise<void>;
}

/**
 * Production dependencies: real clock, cryptographic randomness for codes and tokens.
 * @returns Dependencies for the room service.
 */
export function productionDeps(): RoomDeps {
  const rng: Rng = { next: () => randomInt(0, 2 ** 32) / 2 ** 32 };
  return { now: Date.now, rng, newToken: () => randomBytes(16).toString('hex') };
}

/**
 * Wires everything together: HTTP (health and the built web app), Socket.IO and the room
 * service. It holds no logic of its own.
 * @param env - Validated settings.
 * @param deps - Room service dependencies; tests inject a fake clock.
 * @returns A running app.
 */
export async function startServer(env: Env, deps: RoomDeps = productionDeps()): Promise<App> {
  const serveStatic = createStaticHandler(env.webDist);
  const http = createServer((req, res) => {
    if (req.url === '/health') {
      res.writeHead(200, { 'Content-Type': 'application/json' }).end('{"status":"ok"}');
      return;
    }
    serveStatic(req, res).catch((error: unknown) => {
      console.error(error);
      if (!res.headersSent) res.writeHead(500);
      res.end();
    });
  });

  // When the web app lives on another host (Vercel), only those origins may open the socket.
  const io = new Server<ClientToServerEvents, ServerToClientEvents>(http, {
    serveClient: false,
    ...(env.webOrigins.length > 0 ? { cors: { origin: [...env.webOrigins] } } : {}),
  });
  const rooms = new RoomService(deps);
  const { tick } = attachSocketHandlers(io, rooms);
  const timer = setInterval(tick, TICK_MS);

  await new Promise<void>((resolve) => http.listen(env.port, resolve));
  const address = http.address();
  const port = typeof address === 'object' && address ? address.port : env.port;

  return {
    http,
    port,
    close: async (): Promise<void> => {
      clearInterval(timer);
      await io.close();
    },
  };
}
