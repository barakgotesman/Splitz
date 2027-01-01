import type { Locator, Page } from '@playwright/test';
import type { E2eLang } from './config';

/** A cell of the 7x7 board. */
export interface Cell {
  readonly row: number;
  readonly col: number;
}

/**
 * Stores the language and settings before the app starts, so each test begins in one locale with
 * sound off and the CRT effect on (the default).
 * @param page - The page.
 * @param lang - The language to start in.
 * @returns Resolves when the init script is registered.
 */
export async function seedSettings(page: Page, lang: E2eLang): Promise<void> {
  await page.addInitScript((value) => {
    try {
      if (!window.localStorage.getItem('splitz.settings')) {
        window.localStorage.setItem('splitz.settings', JSON.stringify({ version: 2, lang: value, soundOn: false, crtOn: true }));
      }
    } catch {
      /* storage blocked: the app falls back to the browser language */
    }
  }, lang);
}

/**
 * Opens a path in one language and waits for the first heading or main region.
 * @param page - The page.
 * @param lang - The language.
 * @param url - The route to open.
 * @returns Resolves when the screen has rendered.
 */
export async function open(page: Page, lang: E2eLang, url: string): Promise<void> {
  await seedSettings(page, lang);
  await page.goto(url);
  await page.locator('h1, h2, main').first().waitFor();
  await page.waitForFunction((l) => document.documentElement.lang === l, lang);
}

/**
 * Taps a board square with a real touch/mouse click at the centre of its cell.
 * @param page - The page.
 * @param cell - The square.
 * @returns Resolves after the tap.
 */
export async function tapCell(page: Page, cell: Cell): Promise<void> {
  const canvas = page.getByTestId('board-canvas');
  const box = await canvas.boundingBox();
  if (!box) throw new Error('board canvas not visible');
  await page.mouse.click(box.x + ((cell.col + 0.5) / 7) * box.width, box.y + ((cell.row + 0.5) / 7) * box.height);
}

/**
 * Picks a special rule chip on a Setup screen by its position (random, then the list order).
 * @param page - The page.
 * @param modifier - The modifier id.
 * @returns Resolves after the click.
 */
export async function chooseModifier(page: Page, modifier: 'none' | 'secret-moves' | 'shifting-floor' | 'power-cards' | 'fog'): Promise<void> {
  const order = ['none', 'secret-moves', 'shifting-floor', 'power-cards', 'fog'];
  const chips = page.locator('section[aria-labelledby$="modifier"] button');
  // The vs-computer setup has a leading Random chip; the 2-player setup does not.
  const offset = (await chips.count()) > order.length ? 1 : 0;
  await chips.nth(offset + order.indexOf(modifier)).click();
}

/**
 * Waits for the reel to stop and enters the game.
 * @param page - The page.
 * @returns Resolves when the board is shown.
 */
export async function enterFromReveal(page: Page): Promise<void> {
  await page.waitForFunction(() => {
    const buttons = Array.from(document.querySelectorAll('button'));
    const last = buttons[buttons.length - 1];
    return last !== undefined && !(last as HTMLButtonElement).disabled;
  });
  await page.locator('footer button').last().click();
  await page.getByTestId('board-canvas').waitFor();
}

/**
 * Returns a locator for a button whose accessible name matches.
 * @param page - The page.
 * @param name - Text or pattern.
 * @returns The locator.
 */
export function button(page: Page, name: string | RegExp): Locator {
  return page.getByRole('button', { name });
}
