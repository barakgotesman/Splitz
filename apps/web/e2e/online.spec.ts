import fs from 'node:fs';
import { expect, test } from '@playwright/test';
import type { Browser, BrowserContext, Page } from '@playwright/test';
import { auditScreen, failures } from './support/audit';
import { open } from './support/app';
import { LANGS } from './support/config';
import { ROUTES } from './support/routes';
import type { E2eLang } from './support/config';

/** Context options shared by both players, copied from the running project. */
interface Shape {
  readonly viewport: { width: number; height: number } | null;
  readonly isMobile: boolean;
  readonly hasTouch: boolean;
  readonly deviceScaleFactor: number | undefined;
}

/**
 * Opens a second phone-shaped browser context, so host and guest are separate players.
 * @param browser - The browser.
 * @param shape - Viewport and touch settings of the project.
 * @returns The context and its page.
 */
async function newPlayer(browser: Browser, shape: Shape): Promise<{ context: BrowserContext; page: Page }> {
  const context = await browser.newContext({
    viewport: shape.viewport,
    isMobile: shape.isMobile,
    hasTouch: shape.hasTouch,
    deviceScaleFactor: shape.deviceScaleFactor,
  });
  return { context, page: await context.newPage() };
}

// The 200% zoom window (195px wide) is only audited on the static screens; driving matches there is not meaningful.
test.beforeEach(({}, info) => {
  test.skip(info.project.metadata['informational'] === true, 'informational project');
});

for (const lang of LANGS) {
  test(`join, lobby and online game (${lang})`, async ({ browser, viewport, isMobile, hasTouch, deviceScaleFactor }, info) => {
    const shape: Shape = { viewport, isMobile, hasTouch, deviceScaleFactor };
    const guestLang: E2eLang = lang === 'en' ? 'he' : 'en';
    const host = await newPlayer(browser, shape);
    const guest = await newPlayer(browser, shape);
    const problems: string[] = [];
    try {
      // Host creates a room with a Hebrew or Latin name, as the language suggests.
      await open(host.page, lang, ROUTES.join);
      await host.page.getByRole('tab').nth(1).click();
      await host.page.locator('input').last().fill(lang === 'he' ? 'מארחת' : 'Host');
      await host.page.locator('footer button').first().click();
      const code = (await host.page.getByTestId('room-code').textContent())?.trim() ?? '';
      expect(code).toMatch(/^[A-Z2-9]{5}$/);

      // Guest opens the invite link in the other language with a name in the other script.
      await open(guest.page, guestLang, ROUTES.invite(code));
      await guest.page.locator('input').last().fill(guestLang === 'he' ? 'אורחת' : 'Guest');
      await guest.page.locator('footer button').first().click();
      await guest.page.getByTestId('room-code').waitFor();

      await expect(host.page.getByTestId('room-code')).toBeVisible();
      // Wait until the host sees the guest (the Start button replaces the waiting state).
      await host.page.locator('footer button').first().waitFor();
      await host.page.waitForFunction(() => !document.querySelector('[data-testid="waiting-state"]'));

      problems.push(...failures(await auditScreen(host.page, info, 'lobby-host', lang, { mayScroll: true })));
      problems.push(...failures(await auditScreen(guest.page, info, 'lobby-guest', guestLang, { mayScroll: true })));

      await host.page.locator('footer button').first().click();
      for (const player of [host.page, guest.page]) {
        // The random modifier is revealed first on both phones; wait for the reel, then enter.
        await player.locator('footer button').last().waitFor({ timeout: 20_000 });
        await player.waitForFunction(() => !(document.querySelector('footer button:last-of-type') as HTMLButtonElement | null)?.disabled, null, { timeout: 20_000 });
      }
      problems.push(...failures(await auditScreen(host.page, info, 'modifier-reveal-online', lang, { mayScroll: true })));
      for (const player of [host.page, guest.page]) {
        await player.locator('footer button').last().click();
        await player.getByTestId('board-canvas').waitFor({ timeout: 20_000 });
      }
      await host.page.waitForTimeout(500);
      problems.push(...failures(await auditScreen(host.page, info, 'online-game', lang, { board: true })));
      problems.push(...failures(await auditScreen(guest.page, info, 'online-game-guest', guestLang, { board: true })));
    } finally {
      await host.context.close();
      await guest.context.close();
    }
    expect(problems).toEqual([]);
  });
}

test('3D room does not crash and falls back without WebGL', async ({ page, browser, viewport, isMobile, hasTouch, deviceScaleFactor }, info) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await open(page, 'en', ROUTES.room3d);
  await page.waitForTimeout(1500);
  fs.mkdirSync(`e2e/screenshots/${info.project.name}`, { recursive: true });
  await page.screenshot({ path: `e2e/screenshots/${info.project.name}/room-3d.en.png` });
  expect(errors).toEqual([]);

  // Without WebGL the classic Home is shown at the same route.
  const { context, page: bare } = await newPlayer(browser, { viewport, isMobile, hasTouch, deviceScaleFactor });
  try {
    await bare.addInitScript(() => {
      const original = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function patched(this: HTMLCanvasElement, type: string, ...rest: unknown[]) {
        if (/webgl/i.test(type)) return null;
        return (original as (...args: unknown[]) => unknown).call(this, type, ...rest);
      } as typeof original;
    });
    bare.on('pageerror', (error) => errors.push(error.message));
    await open(bare, 'en', ROUTES.room3d);
    await expect(bare.getByRole('link', { name: /vs computer/i })).toBeVisible();
    const audit = await auditScreen(bare, info, 'room-fallback', 'en', {});
    expect(failures(audit)).toEqual([]);
  } finally {
    await context.close();
  }
  expect(errors).toEqual([]);
});
