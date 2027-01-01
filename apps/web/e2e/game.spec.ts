import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { auditScreen, failures } from './support/audit';
import { chooseModifier, enterFromReveal, open, tapCell } from './support/app';
import { LANGS } from './support/config';
import { ROUTES } from './support/routes';
import type { E2eLang } from './support/config';

type Modifier = 'none' | 'secret-moves' | 'shifting-floor' | 'power-cards' | 'fog';

const MODIFIERS: readonly Modifier[] = ['none', 'shifting-floor', 'power-cards', 'secret-moves', 'fog'];

/**
 * Starts a match against the computer through the real Setup screen.
 * @param page - The page.
 * @param lang - The language.
 * @param modifier - The special rule to pick.
 * @param audit - Audit the reveal screen on the way, when a name is given.
 * @returns Resolves with the board on screen.
 */
async function startVsComputer(page: Page, lang: E2eLang, modifier: Modifier, audit?: (name: string) => Promise<void>): Promise<void> {
  await open(page, lang, ROUTES.setupCpu);
  await chooseModifier(page, modifier);
  await page.locator('footer button').last().click();
  if (modifier !== 'none') {
    await page.locator('footer button').last().waitFor();
    await page.waitForFunction(() => !(document.querySelector('footer button:last-of-type') as HTMLButtonElement | null)?.disabled);
    if (audit) await audit('modifier-reveal');
    await enterFromReveal(page);
  }
  await page.getByTestId('board-canvas').waitFor();
  // The pieces and the tutorial-free board need a couple of frames to settle.
  await page.waitForTimeout(400);
}

// The 200% zoom window (195px wide) is only audited on the static screens; driving matches there is not meaningful.
test.beforeEach(({}, info) => {
  test.skip(info.project.metadata['informational'] === true, 'informational project');
});

for (const lang of LANGS) {
  for (const modifier of MODIFIERS) {
    test(`game ${modifier} (${lang})`, async ({ page }, info) => {
      const problems: string[] = [];
      await startVsComputer(page, lang, modifier, async (name) => {
        problems.push(...failures(await auditScreen(page, info, name, lang, { mayScroll: true })));
      });
      const base = await auditScreen(page, info, `game-${modifier}`, lang, { board: true });
      problems.push(...failures(base));

      if (modifier === 'none' || modifier === 'shifting-floor') {
        // One real move: select a corner piece, then split into the square next to it.
        await tapCell(page, { row: 0, col: 0 });
        await page.waitForTimeout(200);
        problems.push(...failures(await auditScreen(page, info, `game-${modifier}-selected`, lang, { board: true })));
        await tapCell(page, { row: 1, col: 1 });
        await expect(page.getByTestId('status-line')).toBeVisible();
      }

      if (modifier === 'power-cards') {
        // Open a card: the tray shows its armed state and a Cancel button under it.
        await page.getByRole('group').getByRole('button').first().click();
        await page.waitForTimeout(200);
        problems.push(...failures(await auditScreen(page, info, 'game-power-cards-open', lang, { board: true })));
      }

      if (modifier === 'secret-moves') {
        await tapCell(page, { row: 0, col: 0 });
        await tapCell(page, { row: 1, col: 1 });
        await page.waitForTimeout(200);
        problems.push(...failures(await auditScreen(page, info, 'game-secret-moves-picked', lang, { board: true })));
      }

      // Menu dialog, then the forfeit dialog and the Result screen.
      await page.getByRole('button', { name: /menu|תפריט/i }).click();
      await page.getByRole('alertdialog').waitFor();
      problems.push(...failures(await auditScreen(page, info, `game-${modifier}-menu`, lang, { mayScroll: true, scope: '[role="alertdialog"]' })));
      await page.getByRole('alertdialog').getByRole('button').first().click();

      await page.getByRole('button', { name: /forfeit|פרישה/i }).click();
      await page.getByRole('alertdialog').waitFor();
      if (modifier === 'none') {
        problems.push(...failures(await auditScreen(page, info, 'game-forfeit-dialog', lang, { mayScroll: true, scope: '[role="alertdialog"]' })));
      }
      await page.getByRole('alertdialog').getByRole('button').nth(1).click();
      await page.getByTestId('result-banner').waitFor();
      if (modifier === 'none' || modifier === 'fog') {
        problems.push(...failures(await auditScreen(page, info, `result-${modifier}`, lang, { mayScroll: true })));
      }
      expect(problems).toEqual([]);
    });
  }

  test(`two players: handover and fog (${lang})`, async ({ page }, info) => {
    const problems: string[] = [];
    await open(page, lang, ROUTES.setup2p);
    const inputs = page.locator('input');
    // A Hebrew name and the longest Latin name must not break the layout in either language.
    await inputs.nth(0).fill('שלומית-גיבור');
    await inputs.nth(1).fill('WWWWWWWWWWWW');
    await chooseModifier(page, 'fog');
    problems.push(...failures(await auditScreen(page, info, 'setup-2p-filled', lang, { mayScroll: true })));
    await page.locator('footer button').last().click();
    await enterFromReveal(page);
    // Fog on one device: the pass-the-device screen comes first.
    await page.getByRole('dialog').waitFor();
    problems.push(...failures(await auditScreen(page, info, 'handover', lang, { scope: '[role="dialog"]' })));
    await page.getByRole('dialog').getByRole('button').click();
    await page.getByTestId('board-canvas').waitFor();
    await page.waitForTimeout(300);
    problems.push(...failures(await auditScreen(page, info, 'game-2p-fog', lang, { board: true })));
    expect(problems).toEqual([]);
  });
}
