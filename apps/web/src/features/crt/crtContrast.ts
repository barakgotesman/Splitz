import { CRT_CONFIG } from './crtConfig';

/** An sRGB colour with channels 0-255. */
export type Rgb = readonly [number, number, number];

/**
 * Parses a `#rrggbb` colour.
 * @param hex - Colour such as `#007a4d`.
 * @returns The channels.
 */
export function hexToRgb(hex: string): Rgb {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/**
 * Blends a colour over another with the given opacity.
 * @param top - Overlay colour.
 * @param alpha - Overlay opacity, 0 to 1.
 * @param base - Colour underneath.
 * @returns The blended colour.
 */
export function blend(top: Rgb, alpha: number, base: Rgb): Rgb {
  return [0, 1, 2].map((i) => (top[i] ?? 0) * alpha + (base[i] ?? 0) * (1 - alpha)) as unknown as Rgb;
}

/**
 * WCAG relative luminance.
 * @param c - Colour.
 * @returns Luminance from 0 to 1.
 */
export function luminance(c: Rgb): number {
  const [r, g, b] = c.map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  }) as unknown as Rgb;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/**
 * WCAG contrast ratio between two colours.
 * @param a - First colour.
 * @param b - Second colour.
 * @returns Ratio from 1 to 21.
 */
export function contrastRatio(a: Rgb, b: Rgb): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

/**
 * Contrast of text over a background in the worst spot of the overlay. The darkening (scanline
 * plus the corner vignette) is applied to both colours, then separately the bright band.
 * @param text - Text colour.
 * @param background - Background colour.
 * @returns The lower of the darkened-corner and bright-band ratios.
 */
export function worstCaseContrast(text: Rgb, background: Rgb): number {
  const ink: Rgb = [5, 5, 10];
  const white: Rgb = [255, 255, 255];
  const { scanlines, vignette, band } = CRT_CONFIG;
  const darkAlpha = 1 - (1 - scanlines.lineAlpha) * (1 - vignette.cornerAlpha);
  const dark = contrastRatio(blend(ink, darkAlpha, text), blend(ink, darkAlpha, background));
  const bright = contrastRatio(blend(white, band.alpha, text), blend(white, band.alpha, background));
  return Math.min(dark, bright);
}
