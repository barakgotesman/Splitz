import { CanvasTexture, ClampToEdgeWrapping, LinearFilter, NearestFilter, RepeatWrapping, SRGBColorSpace } from 'three';
import { BLOB_SPRITES, SPRITE_GRID } from '../blobSprites';
import { ROOM_CONFIG } from './config';
import type { RoomLabels, ScreenContent } from './types';

const C = ROOM_CONFIG.colors;

/** Font for neon signs and the marquee. Secular One covers Hebrew as well as Latin. */
export const FONT_SIGN = '"Secular One", "Rubik", sans-serif';
/** Font for the CRT. Cousine is Latin only, so Hebrew falls through to Secular One. */
export const FONT_CRT = '"Cousine", "Secular One", monospace';

/** A canvas, its 2D context and the size it was made with. */
interface Drawing {
  readonly canvas: HTMLCanvasElement;
  readonly ctx: CanvasRenderingContext2D;
  readonly w: number;
  readonly h: number;
}

/**
 * Creates a canvas with a 2D context.
 * @param w - Width in pixels.
 * @param h - Height in pixels.
 * @returns The drawing surface.
 * @throws If the browser cannot create a 2D context.
 */
export function makeDrawing(w: number, h: number): Drawing {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2D canvas is not available');
  return { canvas, ctx, w, h };
}

/**
 * Wraps a canvas as a colour-managed texture.
 * @param canvas - Finished drawing.
 * @param repeat - True to tile it (floor and walls).
 * @returns The texture.
 */
export function toTexture(canvas: HTMLCanvasElement, repeat = false): CanvasTexture {
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.wrapS = texture.wrapT = repeat ? RepeatWrapping : ClampToEdgeWrapping;
  if (!repeat) {
    texture.generateMipmaps = false;
    texture.minFilter = LinearFilter;
  }
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}

/**
 * A small deterministic random generator, so the carpet is the same on every visit.
 * @param seed - Any integer.
 * @returns A function returning numbers in [0, 1).
 */
function mulberry32(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Draws one neon-lit confetti shape of the classic 1980s arcade carpet.
 * @param ctx - Context to draw on.
 * @param kind - 0 triangle, 1 zigzag, 2 ring, 3 plus, 4 squiggle, 5 star, 6 dot, 7 square.
 * @param x - Centre x.
 * @param y - Centre y.
 * @param size - Approximate radius.
 * @param color - Neon colour.
 * @param rot - Rotation in radians.
 * @returns Nothing.
 */
function carpetShape(ctx: CanvasRenderingContext2D, kind: number, x: number, y: number, size: number, color: string, rot: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.strokeStyle = color;
  ctx.lineWidth = 7;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.beginPath();
  if (kind === 0) {
    ctx.moveTo(0, -size);
    ctx.lineTo(size * 0.9, size * 0.7);
    ctx.lineTo(-size * 0.9, size * 0.7);
    ctx.closePath();
  } else if (kind === 1) {
    for (let i = 0; i < 5; i++) ctx.lineTo(-size + (i * size) / 2, i % 2 === 0 ? -size * 0.4 : size * 0.4);
  } else if (kind === 2) {
    ctx.arc(0, 0, size * 0.7, 0, Math.PI * 2);
  } else if (kind === 3) {
    ctx.moveTo(-size * 0.7, 0);
    ctx.lineTo(size * 0.7, 0);
    ctx.moveTo(0, -size * 0.7);
    ctx.lineTo(0, size * 0.7);
  } else if (kind === 4) {
    ctx.moveTo(-size, 0);
    ctx.bezierCurveTo(-size * 0.5, -size, 0, size, size * 0.5, -size * 0.2);
    ctx.lineTo(size, size * 0.5);
  } else if (kind === 5) {
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? size * 0.85 : size * 0.38;
      const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
      ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
  } else if (kind === 6) {
    ctx.arc(0, 0, size * 0.28, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
  } else {
    ctx.rect(-size * 0.55, -size * 0.55, size * 1.1, size * 1.1);
  }
  ctx.stroke();
  ctx.restore();
}

/**
 * The carpet: a near-black field densely scattered with neon stars, rings, triangles, squiggles
 * and dots in electric blue, purple, pink, teal and orange, tiled across the floor. It is the
 * colour of the room. Drawn once, unlit (so it glows), with the pattern wrapping seamlessly.
 * @returns A repeating texture.
 */
export function carpetTexture(): CanvasTexture {
  const size = ROOM_CONFIG.textures.carpet;
  const { canvas, ctx } = makeDrawing(size, size);
  ctx.fillStyle = '#0A0716';
  ctx.fillRect(0, 0, size, size);
  const rand = mulberry32(1984);
  const palette = ['#4D7BFF', '#B04DFF', '#FF3D9A', C.teal, C.orange, '#4D7BFF', '#FF3D9A', C.mint];
  const shapes = 64;
  for (let i = 0; i < shapes; i++) {
    const color = palette[i % palette.length] ?? C.mint;
    ctx.shadowColor = color;
    ctx.shadowBlur = 12;
    ctx.globalAlpha = 0.95;
    const x = rand() * size;
    const y = rand() * size;
    const kind = Math.floor(rand() * 8);
    const s = 20 + rand() * 30;
    const rot = rand() * Math.PI * 2;
    // Draw each shape again shifted by a full tile so the pattern wraps without a seam.
    for (const dx of [-size, 0, size]) for (const dy of [-size, 0, size]) carpetShape(ctx, kind, x + dx, y + dy, s, color, rot);
  }
  ctx.globalAlpha = 1;
  return toTexture(canvas, true);
}

/**
 * A wall or ceiling surface: dark indigo panels with faint seams and a neon skirting line.
 * @param skirting - Colour of the glowing stripe near the bottom, or null for none.
 * @returns A texture that stretches over the whole surface.
 */
export function wallTexture(skirting: string | null): CanvasTexture {
  const { canvas, ctx, w, h } = makeDrawing(ROOM_CONFIG.textures.wall, ROOM_CONFIG.textures.wall / 2);
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#120E24');
  grad.addColorStop(1, '#1C1638');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = 'rgba(120,110,200,0.14)';
  ctx.lineWidth = 2;
  for (let x = 0; x <= w; x += w / 8) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
  }
  if (skirting) {
    ctx.shadowColor = skirting;
    ctx.shadowBlur = 22;
    ctx.fillStyle = skirting;
    ctx.fillRect(0, h * 0.82, w, 5);
    ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.fillRect(0, h * 0.82 + 1, w, 1.5);
  }
  return toTexture(canvas);
}

/**
 * A soft round glow, white in the middle fading to transparent. Tinted by the material colour
 * and drawn additively, it fakes light bloom around signs, screens and lamps.
 * @returns A texture.
 */
export function glowTexture(): CanvasTexture {
  const { canvas, ctx, w, h } = makeDrawing(128, 128);
  const grad = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.25, 'rgba(255,255,255,0.45)');
  grad.addColorStop(0.6, 'rgba(255,255,255,0.12)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);
  return toTexture(canvas);
}

/**
 * A glow with a clear hole in the middle: it lights the bezel around a screen without
 * brightening the screen itself.
 * @param hole - Size of the clear middle as a fraction of the whole (0 to 1).
 * @returns A texture.
 */
export function haloTexture(hole: number): CanvasTexture {
  const { canvas, ctx, w, h } = makeDrawing(256, 256);
  const grad = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w * 0.72);
  grad.addColorStop(0, 'rgba(255,255,255,0.9)');
  grad.addColorStop(0.4, 'rgba(255,255,255,0.4)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);
  ctx.clearRect(w * (0.5 - hole / 2), h * (0.5 - hole / 2), w * hole, h * hole);
  return toTexture(canvas);
}

/**
 * Shrinks a font size until the text fits a width.
 * @param ctx - Context whose font family is already chosen through `family`.
 * @param text - The text to measure.
 * @param family - CSS font family.
 * @param px - Preferred size.
 * @param maxWidth - Widest allowed result.
 * @param weight - CSS weight prefix, for example "bold ".
 * @returns The size to use.
 */
function fitFont(ctx: CanvasRenderingContext2D, text: string, family: string, px: number, maxWidth: number, weight = ''): number {
  ctx.font = `${weight}${px}px ${family}`;
  const width = ctx.measureText(text).width;
  return width <= maxWidth ? px : Math.floor((px * maxWidth) / width);
}

/**
 * Draws glowing neon-tube text: wide coloured halos and a pale core.
 * @param ctx - Context to draw on.
 * @param text - The text.
 * @param x - Centre x.
 * @param y - Centre y.
 * @param color - Tube colour.
 * @param px - Preferred font size.
 * @param maxWidth - Widest allowed text.
 * @param dir - Text direction of the language.
 * @param family - Font family.
 * @returns Nothing.
 */
function neonText(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, color: string, px: number, maxWidth: number, dir: 'ltr' | 'rtl', family = FONT_SIGN): void {
  const size = fitFont(ctx, text, family, px, maxWidth);
  ctx.font = `${size}px ${family}`;
  ctx.direction = dir;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.shadowColor = color;
  for (const blur of [44, 24, 10]) {
    ctx.shadowBlur = blur;
    ctx.fillText(text, x, y);
  }
  ctx.shadowBlur = 0;
  ctx.lineWidth = Math.max(2, size * 0.05);
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.strokeText(text, x, y);
}

/**
 * A neon sign: glowing text inside a glowing rounded outline, on a transparent background.
 * @param text - The sign text.
 * @param color - Tube colour.
 * @param dir - Text direction.
 * @returns A texture with alpha.
 */
export function neonSignTexture(text: string, color: string, dir: 'ltr' | 'rtl'): CanvasTexture {
  const w = ROOM_CONFIG.textures.sign * 2;
  const h = ROOM_CONFIG.textures.sign / 2;
  const { canvas, ctx } = makeDrawing(w, h);
  ctx.clearRect(0, 0, w, h);
  ctx.strokeStyle = color;
  ctx.shadowColor = color;
  ctx.lineWidth = 7;
  ctx.shadowBlur = 26;
  ctx.beginPath();
  ctx.roundRect(34, 30, w - 68, h - 60, 46);
  ctx.stroke();
  neonText(ctx, text, w / 2, h / 2 + 6, color, 120, w - 200, dir);
  return toTexture(canvas);
}

/**
 * The lit marquee panel at the top of the hero cabinet.
 * @param text - The brand text.
 * @param dir - Text direction.
 * @returns A texture.
 */
export function marqueeTexture(text: string, dir: 'ltr' | 'rtl'): CanvasTexture {
  const { marqueeW: w, marqueeH: h } = ROOM_CONFIG.textures;
  const { canvas, ctx } = makeDrawing(w, h);
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#3A0B33');
  grad.addColorStop(0.5, '#7A0A45');
  grad.addColorStop(1, '#3A0B33');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);
  // Chasing bulbs along the top and bottom edges.
  ctx.fillStyle = C.gold;
  ctx.shadowColor = C.gold;
  ctx.shadowBlur = 12;
  for (let x = 24; x < w; x += 48) {
    ctx.beginPath();
    ctx.arc(x, 16, 6, 0, Math.PI * 2);
    ctx.arc(x, h - 16, 6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.shadowBlur = 0;
  neonText(ctx, text, w / 2, h / 2 + 4, C.gold, 190, w - 160, dir);
  return toTexture(canvas);
}

/**
 * The high-score board: a title and three rows of glowing initials and digits.
 * @param title - Localised title.
 * @param dir - Text direction of the title.
 * @returns A texture.
 */
export function hiScoreTexture(title: string, dir: 'ltr' | 'rtl'): CanvasTexture {
  const { canvas, ctx, w, h } = makeDrawing(512, 512);
  ctx.fillStyle = '#05030C';
  ctx.fillRect(0, 0, w, h);
  neonText(ctx, title, w / 2, 70, C.gold, 64, w - 60, dir);
  const rows: readonly [string, string, string][] = [
    ['1', 'AAA', '0042800'],
    ['2', 'ZAP', '0037150'],
    ['3', 'BOB', '0029900'],
    ['4', 'SPL', '0021350'],
  ];
  ctx.direction = 'ltr';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = `bold 46px ${FONT_CRT}`;
  rows.forEach(([rank, name, score], i) => {
    const y = 170 + i * 82;
    const color = i === 0 ? C.mint : i === 1 ? C.gold : C.cherryGlow;
    ctx.fillStyle = color;
    ctx.shadowColor = color;
    ctx.shadowBlur = 16;
    ctx.fillText(rank, 40, y);
    ctx.fillText(name, 100, y);
    ctx.fillText(score, 250, y);
  });
  ctx.shadowBlur = 0;
  return toTexture(canvas);
}

/**
 * The small screen of the two-joystick cabinet: two paddles and a ball on blue.
 * @returns A texture.
 */
export function duelScreenTexture(): CanvasTexture {
  const { canvas, ctx, w, h } = makeDrawing(256, 256);
  ctx.fillStyle = '#060B2E';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = C.mint;
  ctx.fillRect(w / 2 - 3, 0, 6, h);
  ctx.fillStyle = C.cherryGlow;
  ctx.shadowColor = C.cherryGlow;
  ctx.shadowBlur = 14;
  ctx.fillRect(24, 70, 14, 64);
  ctx.fillStyle = C.gold;
  ctx.shadowColor = C.gold;
  ctx.fillRect(w - 38, 120, 14, 64);
  ctx.fillStyle = '#FFFFFF';
  ctx.shadowColor = '#FFFFFF';
  ctx.fillRect(150, 100, 14, 14);
  ctx.shadowBlur = 0;
  return toTexture(canvas);
}

/**
 * Paints scanlines and a soft vignette over a CRT drawing.
 * @param ctx - Context of the screen canvas.
 * @param w - Canvas width.
 * @param h - Canvas height.
 * @returns Nothing.
 */
function crtOverlay(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  for (let y = 0; y < h; y += 4) ctx.fillRect(0, y, w, 2);
  const vignette = ctx.createRadialGradient(w / 2, h / 2, h * 0.3, w / 2, h / 2, h * 0.85);
  vignette.addColorStop(0, 'rgba(0,0,0,0)');
  vignette.addColorStop(1, 'rgba(0,0,0,0.6)');
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, w, h);
}

/**
 * Draws a blob sprite from the shared pixel-art set.
 * @param ctx - Context to draw on.
 * @param blob - Which blob.
 * @param x - Left edge.
 * @param y - Top edge.
 * @param cell - Size of the whole sprite square.
 * @param flip - True to mirror it horizontally, so it faces left.
 * @returns Nothing.
 */
function drawBlob(ctx: CanvasRenderingContext2D, blob: 'goop' | 'poppy', x: number, y: number, cell: number, flip: boolean): void {
  const px = cell / SPRITE_GRID;
  for (const [rx, ry, rw, rh, fill] of BLOB_SPRITES[blob]) {
    ctx.fillStyle = fill;
    const left = flip ? SPRITE_GRID - rx - rw : rx;
    ctx.fillRect(Math.round(x + left * px), Math.round(y + ry * px), Math.ceil(rw * px), Math.ceil(rh * px));
  }
}

/**
 * Paints the hero CRT. The important content sits in the middle third so it is still readable
 * when the camera fills a tall, narrow phone viewport with the screen (which crops the sides).
 * @param canvas - The screen canvas (its size is ROOM_CONFIG.textures.screenW x screenH).
 * @param content - What to show.
 * @param labels - Localised strings.
 * @param dir - Text direction of the language.
 * @param timeMs - Clock used only for blinking.
 * @returns Nothing.
 */
export function paintScreen(canvas: HTMLCanvasElement, content: ScreenContent, labels: RoomLabels, dir: 'ltr' | 'rtl', timeMs: number): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;
  const blink = Math.floor(timeMs / 450) % 2 === 0;
  ctx.save();
  ctx.clearRect(0, 0, w, h);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#021A10';
  ctx.fillRect(0, 0, w, h);
  ctx.direction = dir;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  if (content.kind === 'attract') {
    const cell = 46;
    const gx = (w - cell * 7) / 2;
    const gy = h / 2 - cell * 1.5;
    ctx.strokeStyle = 'rgba(5,255,161,0.35)';
    ctx.lineWidth = 2;
    for (let i = 0; i <= 7; i++) {
      ctx.beginPath();
      ctx.moveTo(gx + i * cell, gy);
      ctx.lineTo(gx + i * cell, gy + cell * 3);
      ctx.stroke();
    }
    for (let j = 0; j <= 3; j++) {
      ctx.beginPath();
      ctx.moveTo(gx, gy + j * cell);
      ctx.lineTo(gx + cell * 7, gy + j * cell);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(5,255,161,0.18)';
    ctx.fillRect(gx + 3 * cell, gy + cell, cell, cell);
    drawBlob(ctx, 'goop', gx + cell, gy + cell, cell, false);
    drawBlob(ctx, 'poppy', gx + cell * 5, gy + cell, cell, true);
    ctx.fillStyle = C.mint;
    ctx.shadowColor = C.mint;
    ctx.shadowBlur = 18;
    ctx.font = `${fitFont(ctx, labels.marquee, FONT_SIGN, 88, w * 0.4)}px ${FONT_SIGN}`;
    ctx.fillText(labels.marquee, w / 2, h / 2 - cell * 3);
    if (blink) {
      ctx.font = `bold ${fitFont(ctx, labels.attract, FONT_CRT, 34, w * 0.4, 'bold ')}px ${FONT_CRT}`;
      ctx.fillText(labels.attract, w / 2, h / 2 + cell * 3);
    }
  } else if (content.kind === 'insertCoin') {
    ctx.fillStyle = C.mint;
    ctx.shadowColor = C.mint;
    ctx.shadowBlur = 20;
    if (blink) {
      ctx.font = `bold ${fitFont(ctx, labels.insertCoin, FONT_CRT, 56, w * 0.4, 'bold ')}px ${FONT_CRT}`;
      ctx.fillText(labels.insertCoin, w / 2, h / 2 - 20);
    }
    ctx.fillStyle = C.gold;
    ctx.shadowColor = C.gold;
    ctx.beginPath();
    ctx.ellipse(w / 2, h / 2 + 56, 26, 26, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#7A5800';
    ctx.shadowBlur = 0;
    ctx.fillRect(w / 2 - 3, h / 2 + 40, 6, 32);
  } else if (content.kind === 'loading') {
    const barW = w * 0.4;
    const barH = 38;
    const left = w / 2 - barW / 2;
    ctx.fillStyle = C.mint;
    ctx.shadowColor = C.mint;
    ctx.shadowBlur = 16;
    ctx.font = `bold ${fitFont(ctx, labels.loading, FONT_CRT, 44, barW, 'bold ')}px ${FONT_CRT}`;
    ctx.fillText(labels.loading, w / 2, h / 2 - 50);
    ctx.shadowBlur = 0;
    ctx.strokeStyle = C.mint;
    ctx.lineWidth = 4;
    ctx.strokeRect(left, h / 2 - barH / 2 + 10, barW, barH);
    const segments = 16;
    const lit = Math.round(Math.min(1, Math.max(0, content.progress)) * segments);
    const segW = (barW - 12) / segments;
    ctx.fillStyle = C.mint;
    ctx.shadowColor = C.mint;
    ctx.shadowBlur = 10;
    for (let i = 0; i < lit; i++) ctx.fillRect(left + 6 + i * segW + 1.5, h / 2 - barH / 2 + 16, segW - 3, barH - 12);
    ctx.shadowBlur = 0;
    ctx.font = `bold 26px ${FONT_CRT}`;
    ctx.fillStyle = C.mint;
    ctx.direction = 'ltr';
    ctx.fillText(`${Math.round(content.progress * 100)}%`, w / 2, h / 2 + 88);
  } else {
    ctx.fillStyle = '#D9FFEE';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#021A10';
    ctx.font = `bold ${fitFont(ctx, labels.ready, FONT_CRT, 64, w * 0.4, 'bold ')}px ${FONT_CRT}`;
    ctx.fillText(labels.ready, w / 2, h / 2);
  }
  ctx.restore();
  crtOverlay(ctx, w, h);
}

/**
 * The end wall: a retro sun with a striped lower half over a glowing perspective grid, a
 * mural to frame the hero cabinet that stands in front of it.
 * @returns A texture that stretches over the wall.
 */
export function sunWallTexture(): CanvasTexture {
  const w = ROOM_CONFIG.textures.wall;
  const h = Math.round(w * 0.53);
  const { canvas, ctx } = makeDrawing(w, h);
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#0C0820');
  sky.addColorStop(0.6, '#2A0E4A');
  sky.addColorStop(1, '#12092A');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);
  const cx = w / 2;
  const cy = h * 0.5;
  const r = h * 0.4;
  // The sun: gold at the top melting into cherry, with dark stripes cut into its lower half.
  const sun = ctx.createLinearGradient(0, cy - r, 0, cy + r);
  sun.addColorStop(0, C.gold);
  sun.addColorStop(0.55, C.cherryGlow);
  sun.addColorStop(1, '#8A1FA8');
  ctx.shadowColor = C.cherryGlow;
  ctx.shadowBlur = 50;
  ctx.fillStyle = sun;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#12092A';
  for (let i = 0; i < 6; i++) ctx.fillRect(cx - r, cy + r * 0.1 + i * r * 0.16, r * 2, 3 + i * 3);
  // Grid on the lower part of the wall, fanning out towards the floor.
  ctx.strokeStyle = 'rgba(24,224,224,0.55)';
  ctx.shadowColor = C.teal;
  ctx.shadowBlur = 8;
  ctx.lineWidth = 2;
  const horizon = h * 0.62;
  for (let i = -12; i <= 12; i++) {
    ctx.beginPath();
    ctx.moveTo(cx + i * 6, horizon);
    ctx.lineTo(cx + i * 70, h);
    ctx.stroke();
  }
  for (let j = 0; j < 7; j++) {
    const y = horizon + Math.pow(j / 6, 1.8) * (h - horizon);
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }
  ctx.shadowBlur = 0;
  return toTexture(canvas);
}

/**
 * Abstract game screen art for the repeated cabinets: bright blocks on black. It is white, so
 * each cabinet tints it with its own colour and every screen looks like a different game.
 * @returns A texture.
 */
export function screenArtTexture(): CanvasTexture {
  const { canvas, ctx, w, h } = makeDrawing(64, 64);
  ctx.fillStyle = '#05050A';
  ctx.fillRect(0, 0, w, h);
  const rand = mulberry32(77);
  for (let i = 0; i < 26; i++) {
    ctx.fillStyle = rand() > 0.3 ? '#FFFFFF' : '#7A7A7A';
    ctx.fillRect(Math.floor(rand() * 14) * 4 + 3, Math.floor(rand() * 14) * 4 + 3, 3 + Math.floor(rand() * 2) * 4, 3 + Math.floor(rand() * 2) * 4);
  }
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, h - 5, w, 3);
  const texture = toTexture(canvas);
  texture.magFilter = NearestFilter;
  texture.minFilter = NearestFilter;
  return texture;
}

/**
 * Abstract marquee art for the repeated cabinets: bold bars on a bright panel, tinted per cabinet.
 * @returns A texture.
 */
export function marqueeArtTexture(): CanvasTexture {
  const { canvas, ctx, w, h } = makeDrawing(128, 32);
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#FFFFFF');
  grad.addColorStop(1, '#A0A0A0');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#101018';
  ctx.fillRect(14, 9, 100, 14);
  ctx.fillStyle = '#FFFFFF';
  for (let x = 20; x < 108; x += 14) ctx.fillRect(x, 12, 8, 8);
  return toTexture(canvas);
}

/**
 * The dropped ceiling: near-black tiles with faint seams.
 * @returns A texture that stretches over the ceiling.
 */
export function ceilingTexture(): CanvasTexture {
  const { canvas, ctx, w, h } = makeDrawing(512, 1024);
  ctx.fillStyle = '#0A0716';
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = 'rgba(120,100,200,0.22)';
  ctx.lineWidth = 2;
  for (let x = 0; x <= w; x += w / 6) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
  }
  for (let y = 0; y <= h; y += h / 14) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }
  return toTexture(canvas);
}
