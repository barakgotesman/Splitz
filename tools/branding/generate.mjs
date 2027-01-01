#!/usr/bin/env node
/**
 * Generates the site icons and the social share image into apps/web/public.
 *
 * Everything is drawn from the game's own pixel-art blobs (the same rectangles the board
 * uses) and the game's fonts, rendered with Playwright in the locally installed Chrome. No
 * image is downloaded or traced. Run from the repository root:
 *
 *   node tools/branding/generate.mjs
 *
 * Outputs: favicon.svg, favicon.ico, favicon-32.png, apple-touch-icon.png, icon-192.png,
 * icon-512.png, icon-maskable-512.png and og.png.
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const publicDir = join(root, 'apps', 'web', 'public');

const INK = '#1E1A2E';
const MINT = '#05FFA1';
const CHERRY = '#FF2A6D';
const GOLD = '#FFC700';
const COBALT = '#3B49DF';

/** Pixel rectangles on the 16x16 grid: x, y, width, height, fill (copied from rendering/blobSprites.ts). */
const GOOP = [
  [7, 1, 2, 2, '#071A12'], [4, 3, 8, 2, '#00C97D'], [3, 5, 10, 7, '#05FFA1'],
  [5, 6, 2, 2, '#071A12'], [9, 6, 2, 2, '#071A12'], [6, 9, 4, 2, '#071A12'],
];
const POPPY = [
  [3, 2, 2, 2, '#FFC700'], [7, 1, 2, 3, '#FFC700'], [11, 2, 2, 2, '#FFC700'], [3, 4, 10, 8, '#FF2A6D'],
  [4, 6, 3, 1, '#120208'], [9, 6, 3, 1, '#120208'], [5, 7, 2, 2, '#FFFFFF'], [9, 7, 2, 2, '#FFFFFF'],
  [6, 10, 4, 1, '#120208'],
];

/**
 * Reads a font file and returns it as a CSS data URL so rendering never depends on the network.
 * @param {string} relativePath - Path under node_modules.
 * @returns {string} A `data:` URL.
 */
function fontData(relativePath) {
  const bytes = readFileSync(join(root, 'node_modules', relativePath));
  return `data:font/woff2;base64,${bytes.toString('base64')}`;
}

/**
 * Turns sprite rectangles into SVG `<rect>` elements.
 * @param {ReadonlyArray<readonly [number, number, number, number, string]>} rects - Sprite rectangles.
 * @returns {string} SVG markup.
 */
function spriteRects(rects) {
  return rects.map(([x, y, w, h, fill]) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}"/>`).join('');
}

/**
 * The favicon: the cherry Poppy with its gold crown on the arcade-ink square.
 * @param {{ rounded: boolean, scale: number }} options - Corner style and how large the blob is drawn.
 * @returns {string} A complete SVG document on a 16x16 grid.
 */
function iconSvg({ rounded, scale }) {
  const offset = (16 - 16 * scale) / 2;
  const radius = rounded ? 3.2 : 0;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" shape-rendering="crispEdges">
  <rect width="16" height="16" rx="${radius}" fill="${INK}"/>
  <g transform="translate(${offset} ${offset + 0.6 * scale}) scale(${scale})">${spriteRects(POPPY)}</g>
</svg>`;
}

/**
 * Wraps a PNG in a single-image ICO container, which every browser accepts for /favicon.ico.
 * @param {Buffer} png - A 32x32 PNG.
 * @returns {Buffer} The ICO file.
 */
function pngToIco(png) {
  const header = Buffer.alloc(22);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // type: icon
  header.writeUInt16LE(1, 4); // one image
  header.writeUInt8(32, 6); // width
  header.writeUInt8(32, 7); // height
  header.writeUInt16LE(1, 10); // colour planes
  header.writeUInt16LE(32, 12); // bits per pixel
  header.writeUInt32LE(png.length, 14); // image size
  header.writeUInt32LE(22, 18); // image offset
  return Buffer.concat([header, png]);
}

/**
 * The 1200x630 share image: title, tagline, the two blobs facing each other and a mini board.
 * @param {string} secularOne - Data URL of the Secular One font.
 * @param {string} rubik - Data URL of the Rubik bold font.
 * @returns {string} A complete HTML document.
 */
function ogHtml(secularOne, rubik) {
  const board = Array.from({ length: 49 }, (_, i) => {
    const r = Math.floor(i / 7);
    const c = i % 7;
    const wall = (r === 2 && (c === 2 || c === 4)) || (r === 4 && (c === 2 || c === 4));
    const mine = (r === 0 && c === 0) || (r === 6 && c === 6) || (r === 3 && c === 3) || (r === 2 && c === 3);
    const theirs = (r === 0 && c === 6) || (r === 6 && c === 0) || (r === 3 && c === 4) || (r === 4 && c === 3);
    const fill = wall ? '#0B0918' : mine ? MINT : theirs ? CHERRY : '#2A2547';
    const glow = mine ? `box-shadow:0 0 18px ${MINT}aa;` : theirs ? `box-shadow:0 0 18px ${CHERRY}aa;` : '';
    return `<i style="background:${fill};${glow}"></i>`;
  }).join('');
  return `<!doctype html><html><head><meta charset="utf-8"><style>
@font-face{font-family:'Secular One';src:url(${secularOne}) format('woff2');font-weight:400}
@font-face{font-family:'Rubik';src:url(${rubik}) format('woff2');font-weight:700}
*{box-sizing:border-box;margin:0}
body{width:1200px;height:630px;overflow:hidden;background:${INK};position:relative;font-family:'Rubik',sans-serif;color:#fff}
.glow1{position:absolute;left:-180px;top:-160px;width:640px;height:640px;border-radius:50%;background:radial-gradient(circle,${COBALT}66,transparent 65%)}
.glow2{position:absolute;right:-200px;bottom:-240px;width:760px;height:760px;border-radius:50%;background:radial-gradient(circle,${CHERRY}55,transparent 65%)}
.lines{position:absolute;inset:0;background:repeating-linear-gradient(0deg,rgba(255,255,255,.035) 0 2px,transparent 2px 6px)}
.coin{position:absolute;left:72px;top:64px;font-size:26px;letter-spacing:3px;color:${GOLD};border:3px solid ${GOLD};padding:6px 18px;border-radius:6px}
h1{position:absolute;left:66px;top:140px;font-family:'Secular One',sans-serif;font-weight:400;font-size:172px;line-height:1;letter-spacing:2px;color:${GOLD};text-shadow:0 8px 0 #7a5800,0 0 40px ${GOLD}55}
.tag{position:absolute;left:72px;top:352px;width:540px;font-size:40px;line-height:1.25;font-weight:700}
.tag b{color:${MINT}}.tag em{color:${CHERRY};font-style:normal}
.chips{position:absolute;left:72px;bottom:60px;display:flex;gap:14px}
.chips span{font-size:25px;font-weight:700;padding:10px 20px;border:3px solid #ffffff55;border-radius:6px;background:#ffffff12}
.stage{position:absolute;right:52px;top:76px;width:430px;height:478px}
.board{position:absolute;inset:0;display:grid;grid-template-columns:repeat(7,1fr);gap:7px;padding:22px;background:#120f24;border:5px solid #ffffff44;border-radius:14px;box-shadow:0 14px 0 #00000055}
.board i{display:block;border-radius:5px}
.blob{position:absolute;shape-rendering:crispEdges;filter:drop-shadow(0 10px 0 #00000066)}
.vs{position:absolute;left:172px;top:196px;font-family:'Secular One',sans-serif;font-size:74px;color:#fff;text-shadow:0 5px 0 #000,0 0 26px ${GOLD}}
</style></head><body>
<div class="glow1"></div><div class="glow2"></div>
<div class="coin">INSERT COIN</div>
<h1>SPLITZ</h1>
<div class="tag">Split, leap &amp; <b>infect</b> the <em>7×7</em> arcade grid!</div>
<div class="chips"><span>VS COMPUTER</span><span>2 PLAYERS</span><span>ONLINE</span></div>
<div class="stage">
  <div class="board">${board}</div>
  <svg class="blob" style="left:-62px;top:126px" width="230" height="230" viewBox="0 0 16 16">${spriteRects(GOOP)}</svg>
  <svg class="blob" style="right:-62px;top:160px" width="230" height="230" viewBox="0 0 16 16">${spriteRects(POPPY)}</svg>
  <div class="vs">VS</div>
</div>
<div class="lines"></div>
</body></html>`;
}

/**
 * Renders an HTML document to a PNG buffer at an exact pixel size.
 * @param {import('@playwright/test').Browser} browser - A launched browser.
 * @param {string} html - The document.
 * @param {number} width - Width in pixels.
 * @param {number} height - Height in pixels.
 * @returns {Promise<Buffer>} The PNG.
 */
async function renderPng(browser, html, width, height) {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
  await page.setContent(html, { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready);
  const png = await page.screenshot({ type: 'png', clip: { x: 0, y: 0, width, height } });
  await page.close();
  return png;
}

/**
 * Wraps an SVG document in a page that shows it at a given size.
 * @param {string} svg - SVG markup.
 * @param {number} size - Square size in pixels.
 * @returns {string} HTML.
 */
function svgPage(svg, size) {
  return `<!doctype html><html><body style="margin:0;background:transparent"><div style="width:${size}px;height:${size}px">${svg.replace('<svg ', `<svg width="${size}" height="${size}" `)}</div></body></html>`;
}

mkdirSync(publicDir, { recursive: true });

const browser = await chromium.launch({ channel: 'chrome', headless: true });
try {
  const rounded = iconSvg({ rounded: true, scale: 1 });
  writeFileSync(join(publicDir, 'favicon.svg'), `${rounded}\n`);

  // Square, full-bleed icons: the platform applies its own mask or rounding.
  const square = iconSvg({ rounded: false, scale: 1 });
  const maskable = iconSvg({ rounded: false, scale: 0.7 });

  const fav32 = await renderPng(browser, svgPage(rounded, 32), 32, 32);
  writeFileSync(join(publicDir, 'favicon-32.png'), fav32);
  writeFileSync(join(publicDir, 'favicon.ico'), pngToIco(fav32));
  writeFileSync(join(publicDir, 'apple-touch-icon.png'), await renderPng(browser, svgPage(square, 180), 180, 180));
  writeFileSync(join(publicDir, 'icon-192.png'), await renderPng(browser, svgPage(square, 192), 192, 192));
  writeFileSync(join(publicDir, 'icon-512.png'), await renderPng(browser, svgPage(square, 512), 512, 512));
  writeFileSync(join(publicDir, 'icon-maskable-512.png'), await renderPng(browser, svgPage(maskable, 512), 512, 512));

  const secularOne = fontData('@fontsource/secular-one/files/secular-one-latin-400-normal.woff2');
  const rubik = fontData('@fontsource/rubik/files/rubik-latin-700-normal.woff2');
  writeFileSync(join(publicDir, 'og.png'), await renderPng(browser, ogHtml(secularOne, rubik), 1200, 630));
  console.log('Wrote icons and og.png to', publicDir);
} finally {
  await browser.close();
}
