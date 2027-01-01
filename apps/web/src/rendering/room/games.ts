import { CanvasTexture, NearestFilter, SRGBColorSpace } from 'three';
import { makeDrawing } from './textures';

/** The attract-mode games the cabinet screens cycle through. */
export type GameKind = 'shooter' | 'platformer' | 'puzzle' | 'racer' | 'fighter';

/** Every game kind, in the order cabinets are assigned to them. */
export const GAME_KINDS: readonly GameKind[] = ['shooter', 'platformer', 'puzzle', 'racer', 'fighter'];

/** Width of a game screen in pixels: small on purpose, it is pixel art. */
export const GAME_W = 96;
/** Height of a game screen in pixels. */
export const GAME_H = 88;
/** How often the game screens redraw, in milliseconds (about 10 frames per second). */
export const GAME_FRAME_MS = 100;

/**
 * Draws a filled pixel rectangle with whole-pixel coordinates.
 * @param ctx - Context to draw on.
 * @param color - Fill colour.
 * @param x - Left.
 * @param y - Top.
 * @param w - Width.
 * @param h - Height.
 * @returns Nothing.
 */
function px(ctx: CanvasRenderingContext2D, color: string, x: number, y: number, w: number, h: number): void {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

/**
 * A deterministic hash of an integer into [0, 1), so scrolling stars and blocks do not flicker.
 * @param n - Any integer.
 * @returns A number in [0, 1).
 */
function hash(n: number): number {
  const s = Math.sin(n * 91.7 + 13.1) * 43758.5453;
  return s - Math.floor(s);
}

/**
 * A space shooter: scrolling stars, a swaying invader grid, bullets and a ship that dodges.
 * @param ctx - Context to draw on.
 * @param t - Time in seconds.
 * @returns Nothing.
 */
function paintShooter(ctx: CanvasRenderingContext2D, t: number): void {
  px(ctx, '#050514', 0, 0, GAME_W, GAME_H);
  for (let i = 0; i < 30; i++) px(ctx, i % 3 === 0 ? '#FFFFFF' : '#6A6AB0', hash(i) * GAME_W, (hash(i + 50) * GAME_H + t * (8 + (i % 4) * 6)) % GAME_H, 1, 1);
  const sway = Math.sin(t * 1.2) * 8;
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 7; col++) {
      const x = 12 + col * 11 + sway;
      const y = 8 + row * 9;
      const color = ['#FF2A6D', '#FFC700', '#05FFA1', '#8A6BFF'][row] ?? '#FFFFFF';
      px(ctx, color, x, y, 7, 4);
      px(ctx, color, x + 1, y + 4, 2, 2);
      px(ctx, color, x + 4, y + 4, 2, 2);
    }
  }
  const shipX = 48 + Math.sin(t * 0.9) * 30;
  px(ctx, '#05FFA1', shipX - 4, GAME_H - 10, 9, 4);
  px(ctx, '#05FFA1', shipX - 1, GAME_H - 14, 3, 4);
  for (let b = 0; b < 3; b++) px(ctx, '#FFFFFF', shipX, GAME_H - 16 - ((t * 60 + b * 22) % 66), 1, 4);
  if (Math.floor(t * 1.5) % 3 === 0) {
    const r = ((t * 1.5) % 1) * 7;
    px(ctx, '#FFC700', 40 - r, 20 - r, r * 2, r * 2);
  }
}

/**
 * A platformer: a hero that hops along scrolling ground, past coins and clouds.
 * @param ctx - Context to draw on.
 * @param t - Time in seconds.
 * @returns Nothing.
 */
function paintPlatformer(ctx: CanvasRenderingContext2D, t: number): void {
  px(ctx, '#3A6BFF', 0, 0, GAME_W, GAME_H);
  for (let i = 0; i < 3; i++) {
    const x = ((i * 40 - t * 6) % 130) - 20;
    px(ctx, '#FFFFFF', x, 10 + i * 9, 18, 5);
    px(ctx, '#FFFFFF', x + 4, 7 + i * 9, 10, 4);
  }
  const scroll = t * 28;
  for (let x = -16; x < GAME_W + 16; x += 8) {
    const gx = x - (scroll % 8);
    const col = Math.floor((x + scroll) / 8);
    const gap = hash(col) > 0.9;
    if (!gap) {
      px(ctx, '#7A4A1A', gx, 70, 8, 18);
      px(ctx, '#27C93F', gx, 68, 8, 3);
    }
    if (hash(col + 200) > 0.85) px(ctx, '#FFC700', gx + 2, 50 - (hash(col) > 0.5 ? 8 : 0), 4, 4);
  }
  const phase = (t * 1.3) % 1;
  const jump = phase < 0.5 ? Math.sin((phase / 0.5) * Math.PI) * 22 : 0;
  px(ctx, '#FF2A6D', 26, 58 - jump, 7, 6);
  px(ctx, '#FFD9B0', 28, 52 - jump, 5, 5);
  px(ctx, '#1E1A2E', 26, 64 - jump, 2, 4 + (Math.floor(t * 8) % 2));
  px(ctx, '#1E1A2E', 31, 64 - jump, 2, 4 + ((Math.floor(t * 8) + 1) % 2));
}

/**
 * A falling-block puzzle: a settled stack and a piece that drops and locks in a loop.
 * @param ctx - Context to draw on.
 * @param t - Time in seconds.
 * @returns Nothing.
 */
function paintPuzzle(ctx: CanvasRenderingContext2D, t: number): void {
  px(ctx, '#0A0A1E', 0, 0, GAME_W, GAME_H);
  px(ctx, '#1E1A46', 24, 2, 48, 84);
  const cell = 4;
  const colors = ['#FF2A6D', '#05FFA1', '#FFC700', '#3B49DF', '#8A6BFF', '#18E0E0'];
  const cycle = Math.floor(t / 4);
  for (let row = 0; row < 7; row++) {
    for (let col = 0; col < 12; col++) {
      if (hash(row * 17 + col + cycle * 3) > 0.35 + row * 0.07) continue;
      px(ctx, colors[(row + col) % colors.length] ?? '#FFFFFF', 24 + col * cell, 86 - (row + 1) * cell, cell - 1, cell - 1);
    }
  }
  const fall = (t % 4) / 4;
  const x = 24 + (Math.floor(hash(cycle) * 9) + 1) * cell;
  const y = 2 + fall * 52;
  const color = colors[cycle % colors.length] ?? '#FFFFFF';
  for (const [dx, dy] of [[0, 0], [1, 0], [2, 0], [1, 1]] as const) px(ctx, color, x + dx * cell, y + dy * cell, cell - 1, cell - 1);
  px(ctx, '#FFFFFF', 78, 6, 14, 2);
  px(ctx, '#FFC700', 78, 12, (Math.floor(t) % 12) + 2, 2);
}

/**
 * A racing game: a road in perspective that bends, scrolling stripes, rivals and the player's car.
 * @param ctx - Context to draw on.
 * @param t - Time in seconds.
 * @returns Nothing.
 */
function paintRacer(ctx: CanvasRenderingContext2D, t: number): void {
  px(ctx, '#18B0FF', 0, 0, GAME_W, 34);
  px(ctx, '#7A3BFF', 0, 26, GAME_W, 10);
  px(ctx, '#1E8A3A', 0, 36, GAME_W, GAME_H - 36);
  for (let y = 36; y < GAME_H; y += 2) {
    const depth = (y - 36) / (GAME_H - 36);
    const bend = Math.sin(t * 0.6) * 22 * (1 - depth) * (1 - depth);
    const half = 5 + depth * 34;
    const cx = GAME_W / 2 + bend;
    const stripe = Math.floor((1 / (depth + 0.08)) * 0.6 + t * 6) % 2 === 0;
    px(ctx, stripe ? '#444' : '#555', cx - half, y, half * 2, 2);
    px(ctx, stripe ? '#FF2A6D' : '#FFFFFF', cx - half - 3, y, 3, 2);
    px(ctx, stripe ? '#FF2A6D' : '#FFFFFF', cx + half, y, 3, 2);
    if (stripe && depth > 0.15) px(ctx, '#FFC700', cx - 1, y, 2, 2);
  }
  const rival = ((t * 0.5) % 1);
  px(ctx, '#05FFA1', 44 + Math.sin(t) * 6, 40 + rival * 30, 4 + rival * 6, 3 + rival * 3);
  px(ctx, '#FF2A6D', 40 + Math.sin(t * 2) * 4, GAME_H - 16, 16, 8);
  px(ctx, '#FFFFFF', 42 + Math.sin(t * 2) * 4, GAME_H - 19, 12, 3);
}

/**
 * A one-on-one fighting game: two fighters trading blows, health bars and hit sparks.
 * @param ctx - Context to draw on.
 * @param t - Time in seconds.
 * @returns Nothing.
 */
function paintFighter(ctx: CanvasRenderingContext2D, t: number): void {
  px(ctx, '#2A0E4A', 0, 0, GAME_W, GAME_H);
  px(ctx, '#FF7A1A', 30, 16, 36, 18);
  px(ctx, '#2A0E4A', 30, 24, 36, 3);
  px(ctx, '#3A1A5A', 0, 70, GAME_W, 18);
  const beat = (t * 1.4) % 2;
  const lunge = beat < 1 ? Math.sin(beat * Math.PI) * 14 : 0;
  const lunge2 = beat >= 1 ? Math.sin((beat - 1) * Math.PI) * 14 : 0;
  px(ctx, '#05FFA1', 18 + lunge, 44, 10, 22);
  px(ctx, '#FFD9B0', 20 + lunge, 38, 7, 7);
  px(ctx, '#05FFA1', 28 + lunge, 48 - (beat < 0.5 ? 0 : 0), 6 + lunge * 0.6, 3);
  px(ctx, '#FF2A6D', 68 - lunge2, 44, 10, 22);
  px(ctx, '#FFD9B0', 69 - lunge2, 38, 7, 7);
  px(ctx, '#FF2A6D', 62 - lunge2 * 1.6, 48, 6 + lunge2 * 0.6, 3);
  const hit = (beat > 0.45 && beat < 0.6) || (beat > 1.45 && beat < 1.6);
  if (hit) {
    px(ctx, '#FFFFFF', 44, 46, 8, 2);
    px(ctx, '#FFC700', 46, 43, 4, 8);
  }
  const drain = (t * 4) % 40;
  px(ctx, '#FFFFFF', 4, 4, 40, 5);
  px(ctx, '#27C93F', 5, 5, 38 - Math.min(30, drain * 0.5), 3);
  px(ctx, '#FFFFFF', 52, 4, 40, 5);
  px(ctx, '#27C93F', 53, 5, 38 - Math.min(30, (drain + 14) * 0.4), 3);
}

/**
 * Paints one frame of a game.
 * @param ctx - Context to draw on.
 * @param kind - Which game.
 * @param t - Time in seconds.
 * @returns Nothing.
 */
export function paintGame(ctx: CanvasRenderingContext2D, kind: GameKind, t: number): void {
  switch (kind) {
    case 'shooter': paintShooter(ctx, t); break;
    case 'platformer': paintPlatformer(ctx, t); break;
    case 'puzzle': paintPuzzle(ctx, t); break;
    case 'racer': paintRacer(ctx, t); break;
    case 'fighter': paintFighter(ctx, t); break;
  }
}

/** The animated screens: one small texture per game, shared by every cabinet that plays it. */
export interface GameScreens {
  /** The live textures by game. */
  readonly textures: Readonly<Record<GameKind, CanvasTexture>>;
  /** Redraws the games if enough time has passed since the last frame. Returns true when it did. */
  readonly update: (nowMs: number) => boolean;
  /** Frees the textures. */
  readonly dispose: () => void;
}

/**
 * Creates the animated game screens. They redraw at about 10 frames per second from one shared
 * clock, which is plenty for chunky pixel art and keeps the upload cost low.
 * @returns The screens.
 */
export function createGameScreens(): GameScreens {
  const drawings = new Map<GameKind, { ctx: CanvasRenderingContext2D; texture: CanvasTexture }>();
  for (const kind of GAME_KINDS) {
    const { canvas, ctx } = makeDrawing(GAME_W, GAME_H);
    const texture = new CanvasTexture(canvas);
    texture.colorSpace = SRGBColorSpace;
    texture.magFilter = NearestFilter;
    texture.minFilter = NearestFilter;
    texture.generateMipmaps = false;
    paintGame(ctx, kind, 0);
    drawings.set(kind, { ctx, texture });
  }
  let last = -Infinity;
  return {
    textures: Object.fromEntries(GAME_KINDS.map((k) => [k, drawings.get(k)?.texture])) as Record<GameKind, CanvasTexture>,
    update: (nowMs) => {
      if (nowMs - last < GAME_FRAME_MS) return false;
      last = nowMs;
      for (const kind of GAME_KINDS) {
        const entry = drawings.get(kind);
        if (!entry) continue;
        paintGame(entry.ctx, kind, nowMs / 1000);
        entry.texture.needsUpdate = true;
      }
      return true;
    },
    dispose: () => {
      for (const { texture } of drawings.values()) texture.dispose();
    },
  };
}
