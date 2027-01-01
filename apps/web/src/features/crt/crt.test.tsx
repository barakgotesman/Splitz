// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { I18nProvider } from '../../i18n';
import { loadSettings } from '../../storage';
import { CrtOverlay } from './CrtOverlay';
import { CrtToggle } from './CrtToggle';
import { contrastRatio, hexToRgb, worstCaseContrast } from './crtContrast';
import { requestCrtPowerOn } from './crtStore';
import { HomeScreen } from '../home/HomeScreen';

/**
 * Installs a fake `matchMedia` that reports the given queries as matching.
 * @param matching - Substrings of queries that should match.
 * @returns Nothing.
 */
function mockMedia(matching: readonly string[]): void {
  vi.stubGlobal(
    'matchMedia',
    (query: string) =>
      ({
        matches: matching.some((m) => query.includes(m)),
        media: query,
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
      }) as unknown as MediaQueryList,
  );
}

/**
 * Renders the overlay and a toggle inside the providers they need.
 * @returns Nothing.
 */
function renderBoth(): void {
  render(
    <I18nProvider>
      <CrtOverlay />
      <CrtToggle />
    </I18nProvider>,
  );
}

describe('CRT effect', () => {
  beforeEach(() => mockMedia([]));
  afterEach(() => {
    cleanup();
    localStorage.clear();
    vi.unstubAllGlobals();
  });

  it('renders aria-hidden and non-interactive', () => {
    renderBoth();
    const overlay = screen.getByTestId('crt-overlay');
    expect(overlay.getAttribute('aria-hidden')).toBe('true');
    expect(overlay.querySelector('button, a, input, [tabindex]')).toBeNull();
    expect(overlay.className).toBe('crt');
    expect(document.documentElement.dataset.crt).toBe('on');
  });

  it('is off when the setting is off, and the toggle persists the choice', () => {
    renderBoth();
    fireEvent.click(screen.getByRole('button', { name: /CRT screen effect is on/ }));
    expect(screen.queryByTestId('crt-overlay')).toBeNull();
    expect(loadSettings().crtOn).toBe(false);
    expect(document.documentElement.dataset.crt).toBeUndefined();
    const again = screen.getByRole('button', { name: /CRT screen effect is off/ });
    expect(again.getAttribute('aria-pressed')).toBe('false');
    fireEvent.click(again);
    expect(screen.getByTestId('crt-overlay')).toBeTruthy();
  });

  it('starts off when saved off', () => {
    localStorage.setItem('splitz.settings', JSON.stringify({ version: 2, lang: 'en', soundOn: true, crtOn: false }));
    renderBoth();
    expect(screen.queryByTestId('crt-overlay')).toBeNull();
  });

  it('loads old version 1 settings with the effect on', () => {
    localStorage.setItem('splitz.settings', JSON.stringify({ version: 1, lang: 'he', soundOn: false }));
    expect(loadSettings()).toEqual({ lang: 'he', soundOn: false, crtOn: true });
  });

  it('keeps only static layers with reduced motion', () => {
    mockMedia(['prefers-reduced-motion']);
    renderBoth();
    const overlay = screen.getByTestId('crt-overlay');
    expect(overlay.querySelector('.crt-tube')).toBeTruthy();
    expect(overlay.querySelector('.crt-tube-flicker')).toBeNull();
    expect(overlay.querySelector('.crt-band')).toBeNull();
    expect(screen.queryByTestId('crt-power-on')).toBeNull();
  });

  it('turns off for more contrast and forced colors', () => {
    mockMedia(['prefers-contrast']);
    renderBoth();
    expect(screen.queryByTestId('crt-overlay')).toBeNull();
    cleanup();
    mockMedia(['forced-colors']);
    renderBoth();
    expect(screen.queryByTestId('crt-overlay')).toBeNull();
  });

  it('plays the power-on on load and again on request', () => {
    renderBoth();
    const first = screen.getByTestId('crt-power-on');
    expect(first.querySelector('.crt-power-on')).toBeTruthy();
    act(() => requestCrtPowerOn());
    expect(screen.getByTestId('crt-power-on')).not.toBe(first);
  });

  it('labels the toggle and makes it at least 44px', () => {
    renderBoth();
    const button = screen.getByRole('button', { name: /CRT screen effect/ });
    expect(button.className).toContain('min-h-[44px]');
    expect(button.className).toContain('min-w-[44px]');
  });

  it('puts the toggle on Home next to the sound toggle', () => {
    render(
      <I18nProvider>
        <MemoryRouter>
          <HomeScreen />
        </MemoryRouter>
      </I18nProvider>,
    );
    expect(screen.getByRole('button', { name: /CRT/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: /sound/i })).toBeTruthy();
  });

  it('keeps text contrast at WCAG AA in the worst spot of the overlay', () => {
    const pairs: ReadonlyArray<readonly [string, string, string, number]> = [
      ['body text on cream', '#1e1a2e', '#faf7f2', 4.5],
      ['white on green button', '#ffffff', '#007a4d', 4.5],
      ['white on red button', '#ffffff', '#cc004b', 4.5],
      ['gold text on panel', '#7a5800', '#ede6fa', 4.5],
    ];
    for (const [name, fg, bg, min] of pairs) {
      const plain = contrastRatio(hexToRgb(fg), hexToRgb(bg));
      const worst = worstCaseContrast(hexToRgb(fg), hexToRgb(bg));
      expect(plain, name).toBeGreaterThanOrEqual(min);
      expect(worst, name).toBeGreaterThanOrEqual(min);
    }
  });
});
