import { loadEnv } from './config/env';
import { startServer } from './server';

/**
 * Process entry point: read the environment (failing fast on bad values), start the
 * server and shut down cleanly on SIGTERM, which Railway sends on redeploy.
 * @returns Resolves once the server is listening.
 */
async function main(): Promise<void> {
  const env = loadEnv(process.env);
  const app = await startServer(env);
  console.log(`Splitz server listening on port ${app.port}`);
  process.once('SIGTERM', () => {
    void app.close().then(() => process.exit(0));
  });
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
