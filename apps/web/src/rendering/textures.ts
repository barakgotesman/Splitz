import { CanvasTexture, NearestFilter, SRGBColorSpace } from 'three';
import type { BlobId } from '../storage';
import { BLOB_SPRITES, SPRITE_GRID } from './blobSprites';
import { RENDER_CONFIG } from './config';

/** Names of the glyph textures that are not blobs. */
export type GlyphName = 'dot' | 'diamond' | 'shield' | 'collapse' | 'open' | 'spared' | 'collision' | 'fog' | 'cursor' | 'wall' | 'ring';

const GLYPH_SIZE = 64;

/**
 * Creates a 2D canvas and its context.
 * @param size - Width and height in pixels.
 * @returns The canvas and a context to draw on.
 * @throws If the browser cannot create a 2D context.
 */
function makeCanvas(size: number): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2D canvas is not available');
  return { canvas, ctx };
}

/**
 * Wraps a canvas as a texture with crisp scaling.
 * @param canvas - Finished drawing.
 * @param pixelArt - True to keep hard pixel edges when scaled up.
 * @returns The texture.
 */
function toTexture(canvas: HTMLCanvasElement, pixelArt: boolean): CanvasTexture {
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.generateMipmaps = false;
  texture.magFilter = pixelArt ? NearestFilter : texture.magFilter;
  if (pixelArt) texture.minFilter = NearestFilter;
  texture.needsUpdate = true;
  return texture;
}

/**
 * Draws a blob sprite at its pixel-art resolution.
 * @param blob - Which blob.
 * @returns The texture.
 */
export function blobTexture(blob: BlobId): CanvasTexture {
  const { canvas, ctx } = makeCanvas(SPRITE_GRID);
  for (const [x, y, w, h, fill] of BLOB_SPRITES[blob]) {
    ctx.fillStyle = fill;
    ctx.fillRect(x, y, w, h);
  }
  return toTexture(canvas, true);
}

/**
 * Picks the main color of a blob: the fill of its biggest rectangle.
 * @param blob - Which blob.
 * @returns A CSS color.
 */
export function blobAccent(blob: BlobId): string {
  let best = '#FFFFFF';
  let area = -1;
  for (const [, , w, h, fill] of BLOB_SPRITES[blob]) {
    if (w * h > area) {
      area = w * h;
      best = fill;
    }
  }
  return best;
}

/**
 * Draws one of the small glyphs used on squares.
 * @param name - Which glyph.
 * @returns The texture.
 */
export function glyphTexture(name: GlyphName): CanvasTexture {
  const s = GLYPH_SIZE;
  const { canvas, ctx } = makeCanvas(s);
  const c = RENDER_CONFIG.colors;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  switch (name) {
    case 'dot': {
      // Split: a round dot, as in the Stitch legend.
      ctx.fillStyle = c.dotFill;
      ctx.strokeStyle = c.ink;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(s / 2, s / 2, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'diamond': {
      // Jump: a diamond (a rotated square), as in the Stitch legend.
      ctx.fillStyle = c.diamondFill;
      ctx.strokeStyle = c.ink;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(s / 2, s / 2 - 16);
      ctx.lineTo(s / 2 + 16, s / 2);
      ctx.lineTo(s / 2, s / 2 + 16);
      ctx.lineTo(s / 2 - 16, s / 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'shield': {
      ctx.strokeStyle = c.shield;
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.roundRect(5, 5, s - 10, s - 10, 10);
      ctx.stroke();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(9, 9, s - 18, s - 18, 7);
      ctx.stroke();
      break;
    }
    case 'collapse': {
      // Warning triangle with an exclamation mark.
      ctx.fillStyle = c.collapseBorder;
      ctx.beginPath();
      ctx.moveTo(s / 2, 8);
      ctx.lineTo(s - 8, s - 10);
      ctx.lineTo(8, s - 10);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(s / 2 - 3, 26, 6, 16);
      ctx.beginPath();
      ctx.arc(s / 2, 48, 3.5, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'open': {
      // A wall about to open: an up arrow out of a square.
      ctx.strokeStyle = c.openBorder;
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(s / 2, s - 14);
      ctx.lineTo(s / 2, 16);
      ctx.moveTo(s / 2 - 14, 30);
      ctx.lineTo(s / 2, 14);
      ctx.lineTo(s / 2 + 14, 30);
      ctx.stroke();
      break;
    }
    case 'spared': {
      ctx.strokeStyle = c.sparedBorder;
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(14, 34);
      ctx.lineTo(27, 46);
      ctx.lineTo(50, 18);
      ctx.stroke();
      break;
    }
    case 'collision': {
      ctx.strokeStyle = c.collisionBorder;
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(14, 14);
      ctx.lineTo(s - 14, s - 14);
      ctx.moveTo(s - 14, 14);
      ctx.lineTo(14, s - 14);
      ctx.stroke();
      break;
    }
    case 'fog': {
      ctx.fillStyle = c.fogGlyph;
      ctx.font = 'bold 34px Rubik, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('?', s / 2, s / 2 + 2);
      break;
    }
    case 'cursor': {
      ctx.strokeStyle = c.cursor;
      ctx.lineWidth = 6;
      ctx.setLineDash([10, 6]);
      ctx.strokeRect(3, 3, s - 6, s - 6);
      break;
    }
    case 'wall': {
      // The inner block of a wall, as in the Stitch board.
      ctx.fillStyle = c.wallInner;
      ctx.strokeStyle = c.wallBorder;
      ctx.lineWidth = 3;
      ctx.fillRect(16, 16, s - 32, s - 32);
      ctx.strokeRect(16, 16, s - 32, s - 32);
      break;
    }
    case 'ring': {
      // White core (tinted to the mover's color) between two dark outlines, so it reads on any square.
      for (const [radius, width, color] of [
        [24, 9, '#FFFFFF'],
        [29.5, 3, '#1E1A2E'],
        [18.5, 3, '#1E1A2E'],
      ] as const) {
        ctx.strokeStyle = color;
        ctx.lineWidth = width;
        ctx.beginPath();
        ctx.arc(s / 2, s / 2, radius, 0, Math.PI * 2);
        ctx.stroke();
      }
      break;
    }
  }
  return toTexture(canvas, false);
}
