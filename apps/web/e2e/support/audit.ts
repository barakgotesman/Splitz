/* eslint-disable jsdoc/require-jsdoc -- the tiny closures inside the in-page measurement are not worth a doc block each */
import fs from 'node:fs';
import path from 'node:path';
import type { Page, TestInfo } from '@playwright/test';
import { MIN_CELL, MIN_TAP } from './config';

/** Directory that holds one JSON result per screen x viewport x language (git-ignored). */
export const AUDIT_DIR = path.resolve(import.meta.dirname, '../audit');
/** Directory that holds the screenshots (git-ignored). */
export const SHOT_DIR = path.resolve(import.meta.dirname, '../screenshots');

/** One named assertion of the audit. */
export interface CheckResult {
  readonly pass: boolean;
  readonly detail: string[];
}

/** What a screen audit produces. */
export interface ScreenAudit {
  readonly screen: string;
  readonly project: string;
  readonly lang: string;
  readonly viewport: { readonly width: number; readonly height: number };
  readonly informational: boolean;
  readonly checks: Record<string, CheckResult>;
  /** Measured side of one board cell in CSS px (Game screens only). */
  readonly cellPx: number | null;
  /** True when the page is taller than the viewport, so it scrolls. */
  readonly scrolls: boolean;
}

/** Options of `auditScreen`. */
export interface AuditOptions {
  /** The screen is the Game board: the board checks run too. */
  readonly board?: boolean;
  /** The page is expected to scroll (long content); otherwise a scrolling page is reported. */
  readonly mayScroll?: boolean;
  /** CSS selector of a modal: only its controls are checked for size and reach. */
  readonly scope?: string;
  /** Skip the focus check (for screens without focusable content). */
  readonly skipFocus?: boolean;
}

/** Raw numbers measured inside the page. */
interface PageMeasure {
  hscroll: { scrollWidth: number; innerWidth: number };
  clipped: string[];
  small: string[];
  unreachable: string[];
  truncated: string[];
  inputFont: string[];
  scrolls: boolean;
  overflowPx: number;
  board: { left: number; top: number; right: number; bottom: number; w: number; h: number } | null;
  viewportFit: boolean;
  innerHeight: number;
}

/**
 * Measures the page in the browser. It is self-contained because Playwright serializes it.
 * @param args - Options of the measurement.
 * @param args.minTap - Minimum tap target side.
 * @param args.scope - CSS selector of the element that holds the controls to check.
 * @returns The measurements.
 */
function measureInPage(args: { minTap: number; scope: string }): PageMeasure {
  const { minTap, scope } = args;
  const describe = (el: Element): string => {
    const r = el.getBoundingClientRect();
    const label = (el.getAttribute('aria-label') ?? el.textContent ?? '').trim().replace(/\s+/g, ' ').slice(0, 28);
    return `${el.tagName.toLowerCase()}${el.id ? '#' + el.id : ''}[${label}] ${Math.round(r.width)}x${Math.round(r.height)}@${Math.round(r.left)},${Math.round(r.top)}`;
  };
  const visible = (el: Element): boolean => {
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) return false;
    const s = getComputedStyle(el);
    if (s.visibility === 'hidden' || s.display === 'none' || Number(s.opacity) === 0) return false;
    return true;
  };
  const inSrOnly = (el: Element): boolean => {
    const r = el.getBoundingClientRect();
    return r.width <= 1 && r.height <= 1;
  };
  const w = window.innerWidth;
  const h = window.innerHeight;
  const all = Array.from(document.body.querySelectorAll('*')).filter(visible);

  // Horizontal clipping: skip things inside an ancestor that scrolls or clips on purpose.
  const clippedByAncestor = (el: Element): boolean => {
    for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
      const s = getComputedStyle(p);
      if (/(hidden|auto|scroll|clip)/.test(s.overflowX)) {
        const pr = p.getBoundingClientRect();
        if (pr.left >= -1 && pr.right <= w + 1) return true;
      }
    }
    return false;
  };
  const clipped = all
    .filter((el) => {
      const r = el.getBoundingClientRect();
      return (r.left < -1 || r.right > w + 1) && !inSrOnly(el) && !clippedByAncestor(el) && getComputedStyle(el).position !== 'fixed';
    })
    .slice(0, 12)
    .map(describe);

  const interactive = Array.from(
    (document.querySelector(scope) ?? document.body).querySelectorAll('button, a[href], input, select, textarea, [role="button"], [role="tab"], [role="application"], summary'),
  ).filter((el) => visible(el) && !inSrOnly(el));
  const small = interactive
    .filter((el) => {
      const r = el.getBoundingClientRect();
      return r.width < minTap - 0.5 || r.height < minTap - 0.5;
    })
    .map(describe);

  // Reachable: scroll to it, then it must lie inside the window and nothing may cover its centre.
  const unreachable: string[] = [];
  for (const el of interactive) {
    el.scrollIntoView({ block: 'center', inline: 'center' });
    const r = el.getBoundingClientRect();
    const inside = r.top >= -1 && r.bottom <= h + 1 && r.left >= -1 && r.right <= w + 1;
    const cx = Math.min(Math.max(r.left + r.width / 2, 0), w - 1);
    const cy = Math.min(Math.max(r.top + r.height / 2, 0), h - 1);
    const top = document.elementFromPoint(cx, cy);
    const covered = !(top && (el === top || el.contains(top) || top.contains(el)));
    if (!inside || covered) unreachable.push(`${describe(el)} ${inside ? 'covered by ' + (top ? top.tagName.toLowerCase() : 'nothing') : 'outside window'}`);
  }
  window.scrollTo(0, 0);

  // Text that is clipped: overflow hidden/ellipsis boxes whose content is larger than the box.
  const truncated = all
    .filter((el) => {
      if (!el.textContent || el.textContent.trim() === '' || el.children.length > 0 || inSrOnly(el)) return false;
      const s = getComputedStyle(el);
      const clips = s.overflow !== 'visible' || s.textOverflow === 'ellipsis';
      if (!clips) return false;
      if (el.classList.contains('material-symbols-outlined')) return false;
      return el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1;
    })
    .slice(0, 12)
    .map(describe);

  const inputFont = Array.from(document.body.querySelectorAll('input, textarea, select'))
    .filter(visible)
    .filter((el) => parseFloat(getComputedStyle(el).fontSize) < 16)
    .map((el) => `${describe(el)} font ${getComputedStyle(el).fontSize}`);

  const canvas = document.querySelector('[data-testid="board-canvas"]');
  let board: PageMeasure['board'] = null;
  if (canvas) {
    const r = canvas.getBoundingClientRect();
    board = { left: r.left, top: r.top, right: r.right, bottom: r.bottom, w: r.width, h: r.height };
  }

  const meta = document.querySelector('meta[name="viewport"]')?.getAttribute('content') ?? '';
  return {
    hscroll: { scrollWidth: document.documentElement.scrollWidth, innerWidth: w },
    clipped,
    small,
    unreachable,
    truncated,
    inputFont,
    scrolls: document.documentElement.scrollHeight > h + 1,
    overflowPx: document.documentElement.scrollHeight - h,
    board,
    viewportFit: /viewport-fit=cover/.test(meta),
    innerHeight: h,
  };
}

/**
 * Tabs through the first controls and checks each shows a visible focus indicator.
 * @param page - The page.
 * @returns The controls that showed no focus indicator.
 */
async function focusCheck(page: Page): Promise<string[]> {
  const problems: string[] = [];
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  for (let i = 0; i < 3; i += 1) {
    await page.keyboard.press('Tab');
    const res = await page.evaluate(() => {
      const el = document.activeElement;
      if (!el || el === document.body) return null;
      const s = getComputedStyle(el);
      const outline = s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) > 0;
      const shadow = s.boxShadow !== 'none';
      const label = (el.getAttribute('aria-label') ?? el.textContent ?? el.tagName).trim().slice(0, 24);
      return { ok: outline || shadow, label };
    });
    if (res && !res.ok) problems.push(`no focus ring on "${res.label}"`);
  }
  return problems;
}

/**
 * Runs every automatic assertion on the current page state, saves the screenshot and the JSON
 * result. It never throws for a failed check: the caller decides with `failures()`.
 * @param page - The page.
 * @param info - The running test.
 * @param screen - Short screen name, used in the file names.
 * @param lang - Language of the run.
 * @param options - What else to check.
 * @returns The audit.
 */
export async function auditScreen(
  page: Page,
  info: TestInfo,
  screen: string,
  lang: string,
  options: AuditOptions = {},
): Promise<ScreenAudit> {
  const project = info.project.name;
  const informational = info.project.metadata['informational'] === true;
  // Let fonts and the entry animations settle before measuring.
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(350);

  fs.mkdirSync(path.join(SHOT_DIR, project), { recursive: true });
  await page.screenshot({ path: path.join(SHOT_DIR, project, `${screen}.${lang}.png`), fullPage: false });
  const m = await page.evaluate(measureInPage, { minTap: MIN_TAP, scope: options.scope ?? 'body' });
  const focusProblems = options.skipFocus ? [] : await focusCheck(page);
  if (m.scrolls) {
    const fullDir = path.join(SHOT_DIR, project, 'full');
    fs.mkdirSync(fullDir, { recursive: true });
    await page.screenshot({ path: path.join(fullDir, `${screen}.${lang}.png`), fullPage: true });
  }
  const vp = page.viewportSize() ?? { width: 0, height: 0 };

  const checks: Record<string, CheckResult> = {
    noHorizontalScroll: {
      pass: m.hscroll.scrollWidth <= m.hscroll.innerWidth,
      detail: [`scrollWidth ${m.hscroll.scrollWidth} vs innerWidth ${m.hscroll.innerWidth}`],
    },
    noClippedElements: { pass: m.clipped.length === 0, detail: m.clipped },
    tapTargets44: { pass: m.small.length === 0, detail: m.small },
    controlsReachable: { pass: m.unreachable.length === 0, detail: m.unreachable },
    textNotTruncated: { pass: m.truncated.length === 0, detail: m.truncated },
    inputFont16: { pass: m.inputFont.length === 0, detail: m.inputFont },
    focusVisible: { pass: focusProblems.length === 0, detail: focusProblems },
    viewportFitCover: { pass: m.viewportFit, detail: [m.viewportFit ? 'present' : 'missing'] },
  };
  // Only the Game board screens must fit the window; other pages may scroll (their controls stay reachable).
  if (options.board) {
    // A 568px-tall phone cannot hold the board, a card tray and the buttons: up to 80px of scroll is
    // tolerated there (the board stays fully visible at the top and every control is reachable).
    const tolerated = m.scrolls && m.innerHeight <= 568 && m.overflowPx <= 80;
    checks['fitsWithoutScroll'] = {
      pass: !m.scrolls || tolerated,
      detail: [m.scrolls ? `page is ${m.overflowPx}px taller than the window${tolerated ? ' (tolerated on a 568px phone)' : ''}` : 'fits'],
    };
  }

  let cellPx: number | null = null;
  if (options.board) {
    const b = m.board;
    if (!b) {
      checks['boardVisible'] = { pass: false, detail: ['no board canvas found'] };
    } else {
      cellPx = Math.round((b.w / 7) * 10) / 10;
      const fully = b.left >= -0.5 && b.top >= -0.5 && b.right <= vp.width + 0.5 && b.bottom <= m.innerHeight + 0.5;
      checks['boardVisible'] = { pass: fully, detail: [`board ${Math.round(b.w)}x${Math.round(b.h)} at ${Math.round(b.left)},${Math.round(b.top)}, window ${vp.width}x${m.innerHeight}`] };
      checks['boardSquare'] = { pass: Math.abs(b.w - b.h) <= 1, detail: [`${b.w.toFixed(1)} x ${b.h.toFixed(1)}`] };
      const needs44 = vp.width >= 390 && vp.width <= 430 && vp.height > vp.width;
      checks['cell44'] = { pass: !needs44 || cellPx >= MIN_CELL, detail: [`cell ${cellPx}px${needs44 ? ` (must be >= ${MIN_CELL})` : ' (reported only)'}`] };
    }
  }

  const audit: ScreenAudit = { screen, project, lang, viewport: vp, informational, checks, cellPx, scrolls: m.scrolls };
  fs.mkdirSync(AUDIT_DIR, { recursive: true });
  fs.writeFileSync(path.join(AUDIT_DIR, `${project}__${lang}__${screen}.json`), JSON.stringify(audit, null, 1));
  return audit;
}

/**
 * Lists the failed checks of an audit, as text lines for an assertion message.
 * @param audit - The audit.
 * @param ignore - Check names that are documented known issues on this screen.
 * @returns One line per failed check, empty when all passed.
 */
export function failures(audit: ScreenAudit, ignore: readonly string[] = []): string[] {
  if (audit.informational) return [];
  return Object.entries(audit.checks)
    .filter(([name, r]) => !r.pass && !ignore.includes(name))
    .map(([name, r]) => `${audit.screen}/${audit.lang}/${audit.project} ${name}: ${r.detail.join(' | ')}`);
}
