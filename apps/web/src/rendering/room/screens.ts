import type { CanvasTexture } from 'three';
import { ROOM_CONFIG } from './config';
import { SCREEN_PALETTES, drawMachineIcon } from './screenIcons';
import { FONT_CRT, FONT_SIGN, crtOverlay, fitFont, makeDrawing, neonText, toTexture } from './textures';
import type { MachineId, RoomLabels, ScreenContent } from './types';

const C = ROOM_CONFIG.colors;

/** Scratch canvas used to squash the picture when a screen switches off. */
let scratch: HTMLCanvasElement | null = null;

/**
 * The drawing size of a machine's screen texture: a fixed width and the height that matches the
 * screen's shape, so text is never stretched.
 * @param machine - Which machine.
 * @returns Width and height in pixels.
 */
export function machineScreenSize(machine: MachineId): { readonly w: number; readonly h: number } {
  const spec = ROOM_CONFIG.screens[machine];
  const w = machine === 'hero' ? ROOM_CONFIG.textures.screenW : ROOM_CONFIG.textures.machineScreenW;
  return { w, h: Math.round((w * spec.height) / spec.width) };
}

/**
 * Splits a name into at most two lines on spaces, balancing their lengths, so a long name stays
 * big enough to read when a tall phone crops the sides of the screen.
 * @param text - The name.
 * @returns One or two lines.
 */
function nameLines(text: string): string[] {
  const words = text.trim().split(/\s+/);
  if (words.length < 2) return [text];
  let best = 1;
  let bestDiff = Infinity;
  for (let i = 1; i < words.length; i++) {
    const diff = Math.abs(words.slice(0, i).join(' ').length - words.slice(i).join(' ').length);
    if (diff < bestDiff) {
      bestDiff = diff;
      best = i;
    }
  }
  return [words.slice(0, best).join(' '), words.slice(best).join(' ')];
}

/**
 * Draws the destination name in neon under the icon, in one or two lines that fit the middle of the screen.
 * @param ctx - Context to draw on.
 * @param text - The name.
 * @param accent - Glow colour.
 * @param cx - Centre x.
 * @param top - Vertical centre of the first line.
 * @param maxWidth - Widest allowed line.
 * @param px - Preferred font size.
 * @param dir - Text direction.
 * @returns The y of the bottom edge of the text block.
 */
function drawName(ctx: CanvasRenderingContext2D, text: string, accent: string, cx: number, top: number, maxWidth: number, px: number, dir: 'ltr' | 'rtl'): number {
  const lines = nameLines(text);
  // One size for all lines: the smallest that fits, so the block looks even.
  const size = Math.min(...lines.map((line) => fitFont(ctx, line, FONT_SIGN, px, maxWidth)));
  const lead = size * 1.12;
  lines.forEach((line, i) => neonText(ctx, line, cx, top + i * lead, accent, size, maxWidth, dir));
  return top + (lines.length - 1) * lead + size / 2;
}

/**
 * Paints the resting "attract" picture of a machine: its icon, its destination name and a blinking hint.
 * The important content sits in the middle 40 percent, which is all a tall phone shows when the
 * camera fills the viewport with the screen.
 * @param ctx - Context to draw on.
 * @param machine - Which machine.
 * @param labels - Localised strings.
 * @param dir - Text direction.
 * @param w - Canvas width.
 * @param h - Canvas height.
 * @param blink - True in the lit half of the blink.
 * @returns Nothing.
 */
function paintAttract(ctx: CanvasRenderingContext2D, machine: MachineId, labels: RoomLabels, dir: 'ltr' | 'rtl', w: number, h: number, blink: boolean): void {
  const palette = SCREEN_PALETTES[machine];
  const narrow = w * 0.42;
  drawMachineIcon(ctx, machine, w / 2, h * 0.28, Math.min(narrow * 1.05, h * 0.36));
  const bottom = drawName(ctx, labels.machines[machine], palette.accent, w / 2, h * 0.56, narrow, h * 0.13, dir);
  if (blink) {
    ctx.direction = dir;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = palette.second;
    ctx.shadowColor = palette.second;
    ctx.shadowBlur = 12;
    ctx.font = `bold ${fitFont(ctx, labels.attract, FONT_CRT, 30, narrow, 'bold ')}px ${FONT_CRT}`;
    ctx.fillText(labels.attract, w / 2, Math.min(h * 0.92, bottom + h * 0.1));
    ctx.shadowBlur = 0;
  }
}

/**
 * Paints the boot stages that every machine shares: INSERT COIN, the loading bar and the READY flash.
 * @param ctx - Context to draw on.
 * @param machine - Which machine (for its colours).
 * @param content - The stage.
 * @param labels - Localised strings.
 * @param dir - Text direction.
 * @param w - Canvas width.
 * @param h - Canvas height.
 * @param blink - True in the lit half of the blink.
 * @returns Nothing.
 */
function paintBoot(ctx: CanvasRenderingContext2D, machine: MachineId, content: ScreenContent, labels: RoomLabels, dir: 'ltr' | 'rtl', w: number, h: number, blink: boolean): void {
  const { accent, bg } = SCREEN_PALETTES[machine];
  const narrow = w * 0.42;
  if (content.kind === 'insertCoin') {
    ctx.fillStyle = accent;
    ctx.shadowColor = accent;
    ctx.shadowBlur = 20;
    if (blink) {
      ctx.font = `bold ${fitFont(ctx, labels.insertCoin, FONT_CRT, 56, narrow, 'bold ')}px ${FONT_CRT}`;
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
    const barW = narrow;
    const barH = 38;
    const left = w / 2 - barW / 2;
    ctx.fillStyle = accent;
    ctx.shadowColor = accent;
    ctx.shadowBlur = 16;
    ctx.font = `bold ${fitFont(ctx, labels.loading, FONT_CRT, 44, barW, 'bold ')}px ${FONT_CRT}`;
    ctx.fillText(labels.loading, w / 2, h / 2 - 50);
    ctx.shadowBlur = 0;
    ctx.strokeStyle = accent;
    ctx.lineWidth = 4;
    ctx.strokeRect(left, h / 2 - barH / 2 + 10, barW, barH);
    const segments = 16;
    const lit = Math.round(Math.min(1, Math.max(0, content.progress)) * segments);
    const segW = (barW - 12) / segments;
    ctx.shadowColor = accent;
    ctx.shadowBlur = 10;
    for (let i = 0; i < lit; i++) ctx.fillRect(left + 6 + i * segW + 1.5, h / 2 - barH / 2 + 16, segW - 3, barH - 12);
    ctx.shadowBlur = 0;
    ctx.font = `bold 26px ${FONT_CRT}`;
    ctx.direction = 'ltr';
    ctx.fillText(`${Math.round(content.progress * 100)}%`, w / 2, h / 2 + 88);
  } else {
    ctx.fillStyle = '#D9FFEE';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = bg;
    ctx.font = `bold ${fitFont(ctx, labels.ready, FONT_CRT, 64, narrow, 'bold ')}px ${FONT_CRT}`;
    ctx.fillText(labels.ready, w / 2, h / 2);
  }
}

/**
 * Paints the screen switching off: the READY picture squashes into a bright line, the line
 * shrinks to a dot, and the dot fades, like a tube losing its beam.
 * @param canvas - The screen canvas.
 * @param machine - Which machine.
 * @param progress - 0 (picture) to 1 (black).
 * @param labels - Localised strings.
 * @param dir - Text direction.
 * @returns Nothing.
 */
function paintPowerOff(canvas: HTMLCanvasElement, machine: MachineId, progress: number, labels: RoomLabels, dir: 'ltr' | 'rtl'): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;
  scratch ??= document.createElement('canvas');
  if (scratch.width !== w || scratch.height !== h) {
    scratch.width = w;
    scratch.height = h;
  }
  paintMachineScreen(scratch, machine, { kind: 'ready' }, labels, dir, 0);
  const squash = Math.min(1, progress / 0.6);
  const shrink = Math.max(0, (progress - 0.6) / 0.4);
  const bandH = Math.max(3, h * (1 - squash * squash));
  const bandW = Math.max(6, w * (1 - shrink));
  ctx.save();
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, w, h);
  ctx.globalAlpha = Math.max(0, 1 - shrink * 1.2);
  ctx.drawImage(scratch, 0, 0, w, h, (w - bandW) / 2, (h - bandH) / 2, bandW, bandH);
  ctx.fillStyle = '#FFFFFF';
  ctx.shadowColor = '#FFFFFF';
  ctx.shadowBlur = 24;
  ctx.globalAlpha = Math.max(0, 1 - Math.max(0, shrink - 0.5) * 2);
  ctx.fillRect((w - bandW) / 2, h / 2 - 2, bandW, 4);
  ctx.restore();
}

/**
 * Paints one machine's CRT: its resting attract picture, or a boot stage, or the switch-off.
 * @param canvas - The machine's screen canvas (sized by {@link machineScreenSize}).
 * @param machine - Which machine.
 * @param content - What to show.
 * @param labels - Localised strings.
 * @param dir - Text direction of the language.
 * @param timeMs - Clock used only for blinking; pass 0 for a steady picture.
 * @returns Nothing.
 */
export function paintMachineScreen(canvas: HTMLCanvasElement, machine: MachineId, content: ScreenContent, labels: RoomLabels, dir: 'ltr' | 'rtl', timeMs: number): void {
  if (content.kind === 'powerOff') {
    paintPowerOff(canvas, machine, content.progress, labels, dir);
    crtOverlay(canvas.getContext('2d') as CanvasRenderingContext2D, canvas.width, canvas.height);
    return;
  }
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;
  const blink = Math.floor(timeMs / 450) % 2 === 0;
  ctx.save();
  ctx.clearRect(0, 0, w, h);
  ctx.shadowBlur = 0;
  ctx.fillStyle = SCREEN_PALETTES[machine].bg;
  ctx.fillRect(0, 0, w, h);
  ctx.direction = dir;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (content.kind === 'attract') paintAttract(ctx, machine, labels, dir, w, h, blink);
  else paintBoot(ctx, machine, content, labels, dir, w, h, blink);
  ctx.restore();
  crtOverlay(ctx, w, h);
}

/** What a marquee is painted with. */
const MARQUEE_STYLES: Readonly<Record<Exclude<MachineId, 'hero'>, { readonly top: string; readonly mid: string; readonly text: string; readonly bulbs: string }>> = {
  twoStick: { top: '#0C1450', mid: '#2A3CC8', text: '#E8ECFF', bulbs: C.cherryGlow },
  online: { top: '#04232B', mid: '#0B6F7A', text: '#CFFFFF', bulbs: C.teal },
  hiScore: { top: '#2A1B00', mid: '#7A5500', text: C.gold, bulbs: C.cherryGlow },
  kiosk: { top: '#101A5C', mid: '#3A55D8', text: '#FFFFFF', bulbs: C.orange },
};

/**
 * The lit marquee of a non-hero machine: its destination name in neon between two rows of bulbs,
 * in the machine's own colours.
 * @param machine - Which machine (not the hero, which has the SPLITZ marquee).
 * @param text - The destination name.
 * @param dir - Text direction.
 * @param aspect - Width divided by height of the marquee panel, so the text is not stretched.
 * @returns A texture.
 */
export function machineMarqueeTexture(machine: Exclude<MachineId, 'hero'>, text: string, dir: 'ltr' | 'rtl', aspect: number): CanvasTexture {
  const w = 1024;
  const h = Math.round(w / aspect);
  const { canvas, ctx } = makeDrawing(w, h);
  const style = MARQUEE_STYLES[machine];
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, style.top);
  grad.addColorStop(0.5, style.mid);
  grad.addColorStop(1, style.top);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = style.bulbs;
  ctx.shadowColor = style.bulbs;
  ctx.shadowBlur = 10;
  for (let x = 24; x < w; x += 48) {
    ctx.beginPath();
    ctx.arc(x, 14, 5, 0, Math.PI * 2);
    ctx.arc(x, h - 14, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.shadowBlur = 0;
  neonText(ctx, text, w / 2, h / 2 + 2, style.text, h * 0.56, w - 120, dir);
  return toTexture(canvas);
}
