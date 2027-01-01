import { ROOM_CONFIG } from './config';
import type { MachineId } from './types';
import { FONT_CRT, drawBlob } from './textures';

const C = ROOM_CONFIG.colors;

/** The colours a machine's screen is drawn with. */
export interface ScreenPalette {
  /** Screen background. */
  readonly bg: string;
  /** Main glow colour: name, loading bar and icon. */
  readonly accent: string;
  /** Second colour used by the icon. */
  readonly second: string;
}

/** The look of each machine's screen. Every machine has its own colours so they read as different at a glance. */
export const SCREEN_PALETTES: Readonly<Record<MachineId, ScreenPalette>> = {
  hero: { bg: '#021A10', accent: C.mint, second: C.gold },
  twoStick: { bg: '#0A0A3A', accent: C.cherryGlow, second: C.gold },
  online: { bg: '#021E2A', accent: C.teal, second: '#7FB6FF' },
  hiScore: { bg: '#1C1300', accent: C.gold, second: C.cherryGlow },
  kiosk: { bg: '#0B1040', accent: '#B8C8FF', second: C.orange },
};

/**
 * Draws a glowing stroke or fill with a soft halo. The caller sets the path; this only strokes it.
 * @param ctx - Context to draw on.
 * @param color - Glow colour.
 * @param width - Line width.
 * @returns Nothing.
 */
function glowStroke(ctx: CanvasRenderingContext2D, color: string, width: number): void {
  ctx.strokeStyle = color;
  ctx.shadowColor = color;
  ctx.shadowBlur = width * 3;
  ctx.lineWidth = width;
  ctx.stroke();
  ctx.shadowBlur = 0;
}

/**
 * Hero icon: the two blobs facing each other across three squares of the board.
 * @param ctx - Context to draw on.
 * @param cx - Centre x.
 * @param cy - Centre y.
 * @param size - Width of the icon.
 * @returns Nothing.
 */
function drawBoardIcon(ctx: CanvasRenderingContext2D, cx: number, cy: number, size: number): void {
  const cell = size / 5;
  const left = cx - cell * 2.5;
  const top = cy - cell * 0.75;
  ctx.strokeStyle = 'rgba(5,255,161,0.45)';
  ctx.lineWidth = 2;
  for (let i = 0; i <= 5; i++) {
    ctx.beginPath();
    ctx.moveTo(left + i * cell, top);
    ctx.lineTo(left + i * cell, top + cell * 1.5);
    ctx.stroke();
  }
  for (let j = 0; j <= 1; j++) {
    ctx.beginPath();
    ctx.moveTo(left, top + j * cell * 1.5);
    ctx.lineTo(left + cell * 5, top + j * cell * 1.5);
    ctx.stroke();
  }
  drawBlob(ctx, 'goop', left, top + cell * 0.25, cell * 1.05, false);
  drawBlob(ctx, 'poppy', left + cell * 3.95, top + cell * 0.25, cell * 1.05, true);
}

/**
 * Two-stick icon: two joysticks side by side, one cherry and one gold.
 * @param ctx - Context to draw on.
 * @param cx - Centre x.
 * @param cy - Centre y.
 * @param size - Width of the icon.
 * @returns Nothing.
 */
function drawSticksIcon(ctx: CanvasRenderingContext2D, cx: number, cy: number, size: number): void {
  for (const [dx, color] of [[-0.24, C.cherryGlow], [0.24, C.gold]] as const) {
    const x = cx + dx * size;
    ctx.fillStyle = '#1B1B4A';
    ctx.fillRect(x - size * 0.16, cy + size * 0.2, size * 0.32, size * 0.08);
    ctx.beginPath();
    ctx.moveTo(x, cy + size * 0.22);
    ctx.lineTo(x, cy - size * 0.1);
    glowStroke(ctx, '#E6E6FF', size * 0.035);
    ctx.fillStyle = color;
    ctx.shadowColor = color;
    ctx.shadowBlur = size * 0.1;
    ctx.beginPath();
    ctx.arc(x, cy - size * 0.17, size * 0.13, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
  }
}

/**
 * Online icon: a globe with a cable plug coming in from below.
 * @param ctx - Context to draw on.
 * @param cx - Centre x.
 * @param cy - Centre y.
 * @param size - Width of the icon.
 * @returns Nothing.
 */
function drawGlobeIcon(ctx: CanvasRenderingContext2D, cx: number, cy: number, size: number): void {
  const r = size * 0.34;
  const gy = cy - size * 0.06;
  ctx.beginPath();
  ctx.arc(cx, gy, r, 0, Math.PI * 2);
  glowStroke(ctx, C.teal, size * 0.04);
  ctx.beginPath();
  ctx.ellipse(cx, gy, r * 0.42, r, 0, 0, Math.PI * 2);
  glowStroke(ctx, C.teal, size * 0.025);
  for (const k of [-0.5, 0, 0.5]) {
    ctx.beginPath();
    ctx.moveTo(cx - Math.sqrt(1 - k * k) * r, gy + k * r);
    ctx.lineTo(cx + Math.sqrt(1 - k * k) * r, gy + k * r);
    glowStroke(ctx, C.teal, size * 0.02);
  }
  // The cable drops from the globe and ends in a plug.
  ctx.beginPath();
  ctx.moveTo(cx, gy + r);
  ctx.bezierCurveTo(cx, gy + r + size * 0.16, cx + size * 0.22, gy + r + size * 0.06, cx + size * 0.22, gy + r + size * 0.2);
  glowStroke(ctx, '#7FB6FF', size * 0.035);
  ctx.fillStyle = C.gold;
  ctx.fillRect(cx + size * 0.22 - size * 0.06, gy + r + size * 0.2, size * 0.12, size * 0.1);
}

/**
 * Scoreboard icon: a gold trophy.
 * @param ctx - Context to draw on.
 * @param cx - Centre x.
 * @param cy - Centre y.
 * @param size - Width of the icon.
 * @returns Nothing.
 */
function drawTrophyIcon(ctx: CanvasRenderingContext2D, cx: number, cy: number, size: number): void {
  const s = size;
  ctx.fillStyle = C.gold;
  ctx.shadowColor = C.gold;
  ctx.shadowBlur = s * 0.12;
  ctx.beginPath();
  ctx.moveTo(cx - s * 0.24, cy - s * 0.3);
  ctx.lineTo(cx + s * 0.24, cy - s * 0.3);
  ctx.quadraticCurveTo(cx + s * 0.24, cy + s * 0.12, cx, cy + s * 0.16);
  ctx.quadraticCurveTo(cx - s * 0.24, cy + s * 0.12, cx - s * 0.24, cy - s * 0.3);
  ctx.fill();
  ctx.fillRect(cx - s * 0.04, cy + s * 0.14, s * 0.08, s * 0.14);
  ctx.fillRect(cx - s * 0.16, cy + s * 0.28, s * 0.32, s * 0.07);
  ctx.shadowBlur = 0;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(cx + side * s * 0.27, cy - s * 0.17, s * 0.09, side > 0 ? -Math.PI / 2 : Math.PI / 2, side > 0 ? Math.PI / 2 : (Math.PI * 3) / 2, side < 0);
    glowStroke(ctx, C.gold, s * 0.03);
  }
  ctx.fillStyle = C.cherryGlow;
  ctx.beginPath();
  ctx.arc(cx, cy - s * 0.12, s * 0.06, 0, Math.PI * 2);
  ctx.fill();
}

/**
 * Help kiosk icon: a big question mark in a rounded bubble.
 * @param ctx - Context to draw on.
 * @param cx - Centre x.
 * @param cy - Centre y.
 * @param size - Width of the icon.
 * @returns Nothing.
 */
function drawHelpIcon(ctx: CanvasRenderingContext2D, cx: number, cy: number, size: number): void {
  const r = size * 0.34;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  glowStroke(ctx, '#B8C8FF', size * 0.04);
  ctx.fillStyle = '#E8EEFF';
  ctx.shadowColor = '#B8C8FF';
  ctx.shadowBlur = size * 0.12;
  ctx.font = `bold ${Math.round(size * 0.5)}px ${FONT_CRT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.direction = 'ltr';
  ctx.fillText('?', cx, cy + size * 0.03);
  ctx.shadowBlur = 0;
}

/**
 * Draws a machine's icon, centred.
 * @param ctx - Context to draw on.
 * @param machine - Which machine's icon.
 * @param cx - Centre x.
 * @param cy - Centre y.
 * @param size - Width of the icon.
 * @returns Nothing.
 */
export function drawMachineIcon(ctx: CanvasRenderingContext2D, machine: MachineId, cx: number, cy: number, size: number): void {
  ctx.save();
  switch (machine) {
    case 'hero':
      drawBoardIcon(ctx, cx, cy, size);
      break;
    case 'twoStick':
      drawSticksIcon(ctx, cx, cy, size);
      break;
    case 'online':
      drawGlobeIcon(ctx, cx, cy, size);
      break;
    case 'hiScore':
      drawTrophyIcon(ctx, cx, cy, size);
      break;
    case 'kiosk':
      drawHelpIcon(ctx, cx, cy, size);
      break;
  }
  ctx.restore();
}
