// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { I18nProvider } from '../../i18n';
import { Dock } from './Dock';

/**
 * Renders the dock with spies.
 * @returns The spies.
 */
function renderDock(): { open: ReturnType<typeof vi.fn>; focus: ReturnType<typeof vi.fn> } {
  const open = vi.fn();
  const focus = vi.fn();
  render(
    <I18nProvider>
      <Dock selected="online" onFocusMachine={focus} onOpen={open} />
    </I18nProvider>,
  );
  return { open, focus };
}

describe('Dock', () => {
  afterEach(() => {
    cleanup();
    localStorage.clear();
  });

  it('is a toolbar with one real button per machine, each at least 44px tall', () => {
    renderDock();
    expect(screen.getByRole('toolbar')).toBeTruthy();
    const buttons = screen.getAllByRole('button');
    expect(buttons).toHaveLength(5);
    for (const button of buttons) expect(button.className).toMatch(/min-h-\[(4[4-9]|[5-9]\d)px\]/);
  });

  it('opens the machine of the pressed button', () => {
    const { open } = renderDock();
    fireEvent.click(screen.getByRole('button', { name: 'Scoreboard' }));
    expect(open).toHaveBeenCalledWith('hiScore');
    fireEvent.click(screen.getByRole('button', { name: 'Play vs computer' }));
    expect(open).toHaveBeenCalledWith('hero');
  });

  it('moves focus with the arrow keys and reports the focused machine', () => {
    const { focus } = renderDock();
    const first = screen.getByRole('button', { name: 'Play vs computer' });
    first.focus();
    fireEvent.keyDown(first, { key: 'ArrowRight' });
    expect(document.activeElement).toBe(screen.getByRole('button', { name: '2 players on one device' }));
    expect(focus).toHaveBeenLastCalledWith('twoStick');
    fireEvent.keyDown(document.activeElement as Element, { key: 'End' });
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'How to play' }));
  });
});
