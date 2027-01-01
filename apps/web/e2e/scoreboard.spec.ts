import { expect, test } from '@playwright/test';
import { auditScreen, failures } from './support/audit';
import { open } from './support/app';
import { LANGS } from './support/config';
import { ROUTES } from './support/routes';

const BOARDS = ['open-floor', 'four-pillars', 'the-cross', 'diamond', 'gates'] as const;
const MODIFIERS = ['none', 'secret-moves', 'shifting-floor', 'power-cards', 'fog'] as const;
const DIFFICULTIES = ['easy', 'medium', 'hard'] as const;
const RESULTS = ['win', 'loss', 'draw'] as const;

/**
 * Builds a stored scoreboard in the real format (key `splitz.scoreboard`, version 1) with twenty
 * matches spread over every board, modifier and difficulty.
 * @returns The JSON text to store.
 */
function fullScoreboard(): string {
  const matches = Array.from({ length: 20 }, (_, i) => ({
    id: `seed-${i}`,
    date: new Date(Date.UTC(2026, 11, 30 - i, 12, 0)).toISOString(),
    difficulty: DIFFICULTIES[i % 3],
    board: BOARDS[i % 5],
    modifier: MODIFIERS[(i + 2) % 5],
    score: { you: 20 + (i % 9), computer: 29 - (i % 9) },
    result: RESULTS[i % 3],
  }));
  const totals = { easy: { wins: 12, losses: 3, draws: 1 }, medium: { wins: 7, losses: 8, draws: 2 }, hard: { wins: 1, losses: 14, draws: 0 } };
  return JSON.stringify({ version: 1, totals, matches, lastMatchId: 'seed-0' });
}

for (const lang of LANGS) {
  test(`scoreboard with 20 matches (${lang})`, async ({ page }, info) => {
    const data = fullScoreboard();
    await page.addInitScript((value) => window.localStorage.setItem('splitz.scoreboard', value), data);
    await open(page, lang, ROUTES.scoreboard);
    await expect(page.locator('li, tr').first()).toBeVisible();
    const audit = await auditScreen(page, info, 'scoreboard-full', lang, { mayScroll: true });
    expect(failures(audit)).toEqual([]);

    // Clear results asks for confirmation first.
    await page.getByRole('button', { name: /^(clear|נקה)$/i }).first().click();
    await page.getByRole('alertdialog').waitFor();
    const dialog = await auditScreen(page, info, 'scoreboard-clear-dialog', lang, { mayScroll: true, scope: '[role="alertdialog"]' });
    expect(failures(dialog)).toEqual([]);
  });
}
