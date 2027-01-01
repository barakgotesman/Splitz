// Prints the failed checks (and board cell sizes) of the last run: node e2e/support/show.mjs [filter]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../audit');
const filter = process.argv[2] ?? '';
for (const file of fs.readdirSync(dir).sort()) {
  if (!file.endsWith('.json') || file === 'audit.json' || !file.includes(filter)) continue;
  const a = JSON.parse(fs.readFileSync(path.join(dir, file), 'utf8'));
  const bad = Object.entries(a.checks).filter(([, r]) => !r.pass).map(([k, r]) => `${k}: ${r.detail.join(' | ').slice(0, 160)}`);
  console.log(`${a.project} ${a.lang} ${a.screen}${a.cellPx ? ` cell=${a.cellPx}` : ''}${bad.length ? '\n   ' + bad.join('\n   ') : ''}`);
}
