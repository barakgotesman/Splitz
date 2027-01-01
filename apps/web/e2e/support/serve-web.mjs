// Builds the web app for e2e (pointing at the e2e server) and serves it with `vite preview`.
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const webRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const WEB_PORT = '5190';
const SERVER_URL = 'http://127.0.0.1:4590';
const npx = process.platform === 'win32' ? 'npx.cmd' : 'npx';

const build = spawnSync(npx, ['vite', 'build', '--outDir', 'dist-e2e', '--emptyOutDir'], {
  cwd: webRoot,
  stdio: 'inherit',
  shell: process.platform === 'win32',
  env: { ...process.env, VITE_SERVER_URL: SERVER_URL },
});
if (build.status !== 0) process.exit(build.status ?? 1);

const preview = spawn(npx, ['vite', 'preview', '--outDir', 'dist-e2e', '--host', '127.0.0.1', '--port', WEB_PORT, '--strictPort'], {
  cwd: webRoot,
  stdio: 'inherit',
  shell: process.platform === 'win32',
});
preview.on('exit', (code) => process.exit(code ?? 0));
process.on('SIGTERM', () => preview.kill());
