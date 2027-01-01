// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import { I18nProvider } from '../../i18n';
import { HowToPlayScreen } from './HowToPlayScreen';
import {
  CARDS_EXAMPLE,
  CONVERT_EXAMPLE,
  FOG_EXAMPLE,
  JUMP_EXAMPLE,
  SECRET_EXAMPLE,
  SHIFTING_EXAMPLE,
  SPLIT_EXAMPLE,
} from './examples';

/**
 * Renders the screen inside the providers it needs.
 * @returns Nothing.
 */
function renderScreen(): void {
  render(
    <I18nProvider>
      <MemoryRouter>
        <HowToPlayScreen />
      </MemoryRouter>
    </I18nProvider>,
  );
}

describe('HowToPlayScreen', () => {
  afterEach(() => {
    cleanup();
    localStorage.clear();
  });

  it('shows the base rules, all four modifiers and a way back home', () => {
    renderScreen();
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('HOW TO PLAY');
    const titles = screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent);
    for (const name of ['Secret Moves', 'Shifting Floor', 'Power Cards', 'Fog']) {
      expect(titles).toContain(name);
    }
    expect(screen.getByRole('link', { name: 'Back to Home' }).getAttribute('href')).toBe('/');
    expect(document.querySelectorAll('[data-example]').length).toBe(7);
  });

  it('keeps example boards rectangular', () => {
    const all = [SPLIT_EXAMPLE, JUMP_EXAMPLE, CONVERT_EXAMPLE, SECRET_EXAMPLE, SHIFTING_EXAMPLE, CARDS_EXAMPLE, FOG_EXAMPLE];
    for (const example of all) {
      for (const frame of example.frames) {
        expect(new Set(frame.rows.map((r) => r.length)).size).toBe(1);
      }
    }
  });
});
