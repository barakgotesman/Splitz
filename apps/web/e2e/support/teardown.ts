import fs from 'node:fs';
import path from 'node:path';
import type { ScreenAudit } from './audit';

const AUDIT_DIR = path.resolve(import.meta.dirname, '../audit');

/**
 * Playwright global teardown: merges the per-screen JSON files into `audit/audit.json` (machine
 * readable) and `audit/summary.md` (a table of screen x viewport x language).
 * @returns Nothing.
 */
export default function teardown(): void {
  if (!fs.existsSync(AUDIT_DIR)) return;
  const audits: ScreenAudit[] = fs
    .readdirSync(AUDIT_DIR)
    .filter((f) => f.endsWith('.json') && f !== 'audit.json')
    .map((f) => JSON.parse(fs.readFileSync(path.join(AUDIT_DIR, f), 'utf8')) as ScreenAudit);
  audits.sort((a, b) => `${a.screen}${a.project}${a.lang}`.localeCompare(`${b.screen}${b.project}${b.lang}`));
  fs.writeFileSync(path.join(AUDIT_DIR, 'audit.json'), JSON.stringify(audits, null, 1));

  const projects = [...new Set(audits.map((a) => a.project))];
  const screens = [...new Set(audits.map((a) => a.screen))];
  const lines: string[] = ['| screen | lang | ' + projects.join(' | ') + ' |', '|---|---|' + projects.map(() => '---').join('|') + '|'];
  for (const screen of screens) {
    for (const lang of ['en', 'he']) {
      const cells = projects.map((p) => {
        const a = audits.find((x) => x.screen === screen && x.project === p && x.lang === lang);
        if (!a) return '-';
        const bad = Object.entries(a.checks).filter(([, r]) => !r.pass).map(([n]) => n);
        return bad.length === 0 ? 'pass' : 'FAIL: ' + bad.join(', ');
      });
      lines.push(`| ${screen} | ${lang} | ${cells.join(' | ')} |`);
    }
  }
  const cells = audits.filter((a) => a.cellPx !== null);
  lines.push('', '| game screen | viewport | cell px |', '|---|---|---|');
  for (const a of cells) if (a.lang === 'en') lines.push(`| ${a.screen} | ${a.project} | ${a.cellPx} |`);
  fs.writeFileSync(path.join(AUDIT_DIR, 'summary.md'), lines.join('\n'));
}
