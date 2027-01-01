// Builds and starts the real Splitz server for the online e2e screens.
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..');
const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';

const build = spawnSync(npm, ['run', 'build', '-w', '@splitz/server'], {
  cwd: repoRoot,
  stdio: 'inherit',
  shell: process.platform === 'win32',
});
if (build.status !== 0) process.exit(build.status ?? 1);

const server = spawn(process.execPath, ['apps/server/dist/server.cjs'], {
  cwd: repoRoot,
  stdio: 'inherit',
  env: { ...process.env, PORT: '4590', WEB_ORIGIN: 'http://127.0.0.1:5190' },
});
server.on('exit', (code) => process.exit(code ?? 0));
process.on('SIGTERM', () => server.kill());
