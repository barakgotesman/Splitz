import { expect, test } from '@playwright/test';
import { auditScreen, failures } from './support/audit';
import { open } from './support/app';
import { LANGS } from './support/config';

/** Screens that need no match: each is opened by URL, audited and screenshotted. */
const STATIC_SCREENS: readonly { name: string; url: string; mayScroll: boolean }[] = [
  { name: 'home', url: '/', mayScroll: false },
  { name: 'how-to-play', url: '/how-to-play', mayScroll: true },
  { name: 'setup-cpu', url: '/setup/cpu', mayScroll: true },
  { name: 'setup-2p', url: '/setup/2p', mayScroll: true },
  { name: 'join', url: '/join', mayScroll: false },
  { name: 'join-invite', url: '/room/K7QH4', mayScroll: false },
  { name: 'scoreboard-empty', url: '/scoreboard', mayScroll: false },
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
