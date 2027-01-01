import { expect, test } from '@playwright/test';
import { auditScreen, failures } from './support/audit';
import { open } from './support/app';
import { LANGS } from './support/config';
import { ROUTES } from './support/routes';

/** Screens that need no match: each is opened by URL, audited and screenshotted. */
const STATIC_SCREENS: readonly { name: string; url: string; mayScroll: boolean }[] = [
  { name: 'home', url: ROUTES.home, mayScroll: false },
  { name: 'how-to-play', url: ROUTES.howToPlay, mayScroll: true },
  { name: 'setup-cpu', url: ROUTES.setupCpu, mayScroll: true },
  { name: 'setup-2p', url: ROUTES.setup2p, mayScroll: true },
  { name: 'join', url: ROUTES.join, mayScroll: false },
  { name: 'join-invite', url: ROUTES.invite('K7QH4'), mayScroll: false },
  { name: 'scoreboard-empty', url: ROUTES.scoreboard, mayScroll: false },
];

for (const lang of LANGS) {
  for (const screen of STATIC_SCREENS) {
    test(`${screen.name} (${lang})`, async ({ page }, info) => {
      await open(page, lang, screen.url);
      const audit = await auditScreen(page, info, screen.name, lang, { mayScroll: screen.mayScroll });
      expect(failures(audit)).toEqual([]);
    });
  }
}
