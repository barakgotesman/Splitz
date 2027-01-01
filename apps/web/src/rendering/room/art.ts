import { RepeatWrapping } from 'three';
import type { CanvasTexture } from 'three';
import { ROOM_CONFIG } from './config';
import { makeDrawing, toTexture } from './textures';

const C = ROOM_CONFIG.colors;

/** How many distinct painted side-art designs there are. */
export const SIDE_ART_VARIANTS = 4;
/** How many distinct wall posters there are. */
export const POSTER_VARIANTS = 3;

/**
 * Painted side art of an arcade cabinet, drawn on canvas. Every variant is a different design
 * (stripes, a planet over stars, flames, a checker with a bolt), not just a different colour.
 * @param variant - Which design, 0 to SIDE_ART_VARIANTS - 1.
 * @returns A tall texture in full colour.
 */
export function sideArtTexture(variant: number): CanvasTexture {
  const { canvas, ctx, w, h } = makeDrawing(128, 512);
  ctx.fillStyle = '#0B0818';
  ctx.fillRect(0, 0, w, h);
  if (variant === 0) {
    const colors = [C.cherryGlow, C.gold, C.teal];
    for (let i = -4; i < 14; i++) {
      ctx.fillStyle = colors[((i % 3) + 3) % 3] ?? C.gold;
      ctx.beginPath();
      ctx.moveTo(0, i * 46);
      ctx.lineTo(w, i * 46 - 64);
      ctx.lineTo(w, i * 46 - 64 + 22);
      ctx.lineTo(0, i * 46 + 22);
      ctx.fill();
    }
  } else if (variant === 1) {
    for (let i = 0; i < 70; i++) {
      ctx.fillStyle = i % 5 === 0 ? '#FFFFFF' : '#6A6AD0';
      ctx.fillRect(((i * 53) % 124) + 2, ((i * 97) % 500) + 4, 2, 2);
    }
    const planet = ctx.createRadialGradient(50, 150, 6, 64, 170, 66);
    planet.addColorStop(0, '#FFE08A');
    planet.addColorStop(0.5, C.orange);
    planet.addColorStop(1, '#7A1FA8');
    ctx.fillStyle = planet;
    ctx.beginPath();
    ctx.arc(64, 170, 58, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = C.mint;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.ellipse(64, 170, 100, 16, -0.4, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = C.cobalt;
    ctx.fillRect(0, 380, w, 132);
    ctx.fillStyle = C.mint;
    for (let i = 0; i < 5; i++) ctx.fillRect(14 + i * 22, 400 + (i % 2) * 20, 12, 70);
  } else if (variant === 2) {
    for (let layer = 0; layer < 5; layer++) {
      ctx.fillStyle = ['#8A1FA8', C.cherry, C.cherryGlow, C.orange, C.gold][layer] ?? C.gold;
      ctx.beginPath();
      ctx.moveTo(0, h);
      for (let y = h; y > 40 + layer * 30; y -= 8) ctx.lineTo(Math.sin(y * 0.05 + layer * 1.3) * (16 - layer * 2) + 64 + (layer - 2) * 10, y);
      ctx.lineTo(w, 40 + layer * 30);
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fill();
    }
  } else {
    for (let y = 0; y < 512; y += 32) for (let x = 0; x < 128; x += 32) {
      ctx.fillStyle = (x + y) % 64 === 0 ? C.cobalt : '#0B0818';
      ctx.fillRect(x, y, 32, 32);
    }
    ctx.fillStyle = C.gold;
    ctx.beginPath();
    ctx.moveTo(78, 120);
    ctx.lineTo(32, 250);
    ctx.lineTo(62, 250);
    ctx.lineTo(46, 370);
    ctx.lineTo(100, 220);
    ctx.lineTo(70, 220);
    ctx.closePath();
    ctx.fill();
  }
  return toTexture(canvas);
}

/**
 * A wall poster: abstract art, no text (a retro skyline at sunset, two cartoon blobs, a spaceship).
 * @param variant - Which poster, 0 to POSTER_VARIANTS - 1.
 * @returns A texture.
 */
export function posterTexture(variant: number): CanvasTexture {
  const { canvas, ctx, w, h } = makeDrawing(192, 256);
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, ['#3A0B5A', '#0B2A6A', '#120828'][variant] ?? '#120828');
  sky.addColorStop(1, ['#FF5A7A', '#18B0FF', '#3A0B5A'][variant] ?? '#3A0B5A');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);
  if (variant === 0) {
    ctx.fillStyle = C.gold;
    ctx.beginPath();
    ctx.arc(96, 150, 50, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#12092A';
    for (let i = 0; i < 9; i++) ctx.fillRect(i * 22, 150 + (i % 3) * 12 - 20 - (i * 7 % 30), 18, 140);
  } else if (variant === 1) {
    ctx.fillStyle = C.mint;
    ctx.beginPath();
    ctx.arc(62, 140, 44, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = C.cherryGlow;
    ctx.beginPath();
    ctx.arc(134, 156, 36, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0B0818';
    for (const [x, y] of [[48, 130], [76, 130], [122, 148], [148, 148]] as const) ctx.fillRect(x, y, 10, 14);
    ctx.fillRect(52, 160, 22, 5);
    ctx.fillRect(126, 172, 20, 5);
  } else {
    ctx.fillStyle = '#D8D8F0';
    ctx.beginPath();
    ctx.moveTo(96, 40);
    ctx.lineTo(130, 190);
    ctx.lineTo(62, 190);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = C.cherryGlow;
    ctx.fillRect(56, 170, 80, 16);
    ctx.fillStyle = C.gold;
    ctx.beginPath();
    ctx.moveTo(78, 192);
    ctx.lineTo(96, 236);
    ctx.lineTo(114, 192);
    ctx.fill();
  }
  ctx.strokeStyle = '#E8E0F8';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, w - 8, h - 8);
  return toTexture(canvas);
}

/**
 * A strip of marquee bulbs: two lit, one dark, repeating. Sliding its offset makes the lights chase.
 * @returns A repeating texture (8 bulbs wide).
 */
export function bulbStripTexture(): CanvasTexture {
  const { canvas, ctx, w, h } = makeDrawing(96, 16);
  ctx.fillStyle = '#100A1E';
  ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 8; i++) {
    const lit = i % 3 !== 2;
    ctx.fillStyle = lit ? '#FFE9A0' : '#3A2E12';
    ctx.beginPath();
    ctx.arc(6 + i * 12, 8, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }
  const texture = toTexture(canvas, true);
  texture.wrapS = RepeatWrapping;
  return texture;
}

/**
 * The glare on curved CRT glass: a soft diagonal highlight in the top corner, white and faint.
 * @returns A texture with alpha.
 */
export function glareTexture(): CanvasTexture {
  const { canvas, ctx, w, h } = makeDrawing(128, 128);
  ctx.clearRect(0, 0, w, h);
  const g = ctx.createLinearGradient(0, 0, w * 0.9, h * 0.9);
  g.addColorStop(0, 'rgba(255,255,255,0.55)');
  g.addColorStop(0.35, 'rgba(255,255,255,0.12)');
  g.addColorStop(0.6, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(10, 10);
  ctx.lineTo(w - 24, 10);
  ctx.quadraticCurveTo(w * 0.5, h * 0.35, 10, h - 24);
  ctx.closePath();
  ctx.fill();
  return toTexture(canvas);
}

/**
 * A light shaft from a ceiling spot: bright at the top, fading down and out to the sides, with faint streaks.
 * @returns A texture with alpha.
 */
export function shaftTexture(): CanvasTexture {
  const { canvas, ctx, w, h } = makeDrawing(128, 256);
  ctx.clearRect(0, 0, w, h);
  for (let x = 0; x < w; x++) {
    const edge = 1 - Math.abs((x - w / 2) / (w / 2));
    const streak = 0.75 + 0.25 * Math.sin(x * 0.9) * Math.sin(x * 0.23);
    ctx.fillStyle = `rgba(255,255,255,${Math.pow(edge, 1.6) * streak})`;
    ctx.fillRect(x, 0, 1, h);
  }
  ctx.globalCompositeOperation = 'destination-in';
  const fade = ctx.createLinearGradient(0, 0, 0, h);
  fade.addColorStop(0, 'rgba(0,0,0,1)');
  fade.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = fade;
  ctx.fillRect(0, 0, w, h);
  return toTexture(canvas);
}

/**
 * A dark, irregular stain for the carpet (spilled soda).
 * @returns A texture with alpha.
 */
export function stainTexture(): CanvasTexture {
  const { canvas, ctx, w, h } = makeDrawing(128, 128);
  ctx.clearRect(0, 0, w, h);
  for (const [x, y, r] of [[60, 64, 38], [84, 52, 22], [40, 86, 20], [78, 88, 16]] as const) {
    const g = ctx.createRadialGradient(x, y, 2, x, y, r);
    g.addColorStop(0, 'rgba(0,0,0,0.75)');
    g.addColorStop(0.7, 'rgba(0,0,0,0.45)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  }
  return toTexture(canvas);
}
