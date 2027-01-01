// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import { I18nProvider } from '../../i18n';
import { HomeScreen } from './HomeScreen';

/**
 * Renders Home inside the providers it needs.
 * @returns Nothing.
 */
function renderHome(): void {
  render(
    <I18nProvider>
      <MemoryRouter>
        <HomeScreen />
      </MemoryRouter>
    </I18nProvider>,
  );
}

describe('HomeScreen', () => {
  afterEach(() => {
    cleanup();
    localStorage.clear();
  });

  it('links the three modes and the footer pages', () => {
    renderHome();
    const hrefs = screen.getAllByRole('link').map((a) => a.getAttribute('href'));
    expect(hrefs).toEqual(['/setup/cpu', '/setup/2p', '/join', '/how-to-play', '/scoreboard']);
  });

  it('switches language and document direction', () => {
    renderHome();
    fireEvent.click(screen.getByRole('button', { name: 'עברית' }));
    expect(document.documentElement.dir).toBe('rtl');
    expect(screen.getByRole('heading', { level: 1 }).textContent).toContain('ספליץ');
    fireEvent.click(screen.getByRole('button', { name: 'EN' }));
    expect(document.documentElement.dir).toBe('ltr');
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('SPLITZ');
  });

  it('toggles sound and remembers it', () => {
    renderHome();
    const toggle = screen.getByRole('button', { name: /sound|צליל/i });
    expect(toggle.getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(toggle);
    expect(toggle.getAttribute('aria-pressed')).toBe('false');
    expect(localStorage.getItem('splitz.settings')).toContain('"soundOn":false');
  });
});
