import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const webRoot = fileURLToPath(new URL('..', import.meta.url));
const html = readFileSync(`${webRoot}index.html`, 'utf8');

/**
 * Reads the content of a meta tag from index.html.
 * @param attribute - `name` or `property`.
 * @param key - The attribute value, for example `og:image`.
 * @returns The content, or null when the tag is missing.
 */
function meta(attribute: 'name' | 'property', key: string): string | null {
  const tag = html.match(new RegExp(`<meta\\s+${attribute}="${key}"[^>]*?content="([^"]*)"`, 's'));
  return tag?.[1] ?? null;
}

/**
 * Reads the pixel size of a PNG from its header.
 * @param file - Path of a PNG file.
 * @returns Width and height in pixels.
 */
function pngSize(file: string): { width: number; height: number } {
  const bytes = readFileSync(file);
  return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
}

describe('page metadata', () => {
  it('has a title and a description that fits a search snippet', () => {
    expect(html).toMatch(/<title>SPLITZ[^<]+<\/title>/);
    const description = meta('name', 'description') ?? '';
    expect(description.length).toBeGreaterThan(70);
    expect(description.length).toBeLessThanOrEqual(160);
  });

  it('describes the page for link previews on Open Graph and X', () => {
    for (const key of ['og:title', 'og:description', 'og:image', 'og:url', 'og:type']) {
      expect(meta('property', key), key).toBeTruthy();
    }
    expect(meta('name', 'twitter:card')).toBe('summary_large_image');
    expect(meta('name', 'twitter:image')).toBe(meta('property', 'og:image'));
    expect(meta('property', 'og:image:alt')).toBeTruthy();
  });

  it('uses an absolute image URL that points to a real 1200x630 PNG', () => {
    const image = meta('property', 'og:image') ?? '';
    expect(image).toMatch(/^https:\/\/.+\/og\.png$/);
    const file = `${webRoot}public/og.png`;
    expect(existsSync(file)).toBe(true);
    expect(pngSize(file)).toEqual({ width: 1200, height: 630 });
    expect(meta('property', 'og:image:width')).toBe('1200');
    expect(meta('property', 'og:image:height')).toBe('630');
  });

  it('links icons and a manifest that exist in public/', () => {
    const hrefs = [...html.matchAll(/<link\s[^>]*href="(\/[^"#?]+)"/g)].map((m) => m[1] ?? '');
    expect(hrefs.length).toBeGreaterThanOrEqual(5);
    for (const href of hrefs) expect(existsSync(`${webRoot}public${href}`), href).toBe(true);
  });

  it('ships a valid manifest with the three icon sizes', () => {
    const manifest = JSON.parse(readFileSync(`${webRoot}public/manifest.webmanifest`, 'utf8')) as {
      name: string;
      start_url: string;
      icons: Array<{ src: string; sizes: string; purpose?: string }>;
    };
    expect(manifest.name).toContain('SPLITZ');
    expect(manifest.start_url).toBe('/');
    expect(manifest.icons.map((i) => i.sizes).sort()).toEqual(['192x192', '512x512', '512x512']);
    expect(manifest.icons.some((i) => i.purpose === 'maskable')).toBe(true);
    for (const icon of manifest.icons) {
      const size = Number(icon.sizes.split('x')[0]);
      expect(pngSize(`${webRoot}public${icon.src}`)).toEqual({ width: size, height: size });
    }
  });
});
