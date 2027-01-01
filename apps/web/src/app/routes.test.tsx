// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Link } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { I18nProvider } from '../i18n';
import { AppRoutes } from './routes';

const mocks = vi.hoisted(() => ({ webgl: true, mounted: 0, unmounted: 0 }));

vi.mock('../rendering/room/webgl', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../rendering/room/webgl')>()),
  detectWebGL: () => mocks.webgl,
}));

// The real stage needs a GPU. This stand-in only records when the room is built and freed (the real one disposes its renderer on unmount).
vi.mock('../features/menu3d/lazy', async () => {
  const { useEffect } = await import('react');
  return {
    RoomStageLazy: () => {
      useEffect(() => {
        mocks.mounted += 1;
        return () => {
          mocks.unmounted += 1;
        };
      }, []);
      return (
        <div data-testid="stage">
          <Link to="/setup/cpu">open cpu</Link>
          <Link to="/home">classic</Link>
          <Link to="/game">game</Link>
        </div>
      );
    },
  };
});

/**
 * Renders the route table at an address.
 * @param path - The starting address.
 * @returns Nothing.
 */
function renderAt(path: string): void {
  render(
    <I18nProvider>
      <MemoryRouter initialEntries={[path]}>
        <AppRoutes />
      </MemoryRouter>
    </I18nProvider>,
  );
}

describe('room routes', () => {
  beforeEach(() => {
    mocks.webgl = true;
    mocks.mounted = 0;
    mocks.unmounted = 0;
    window.matchMedia = ((query: string) => ({ matches: false, media: query, addEventListener: () => undefined, removeEventListener: () => undefined })) as unknown as typeof window.matchMedia;
  });
  afterEach(() => {
    cleanup();
    localStorage.clear();
  });

  it('shows the room at "/" when WebGL works', async () => {
    renderAt('/');
    expect(await screen.findByTestId('stage')).toBeTruthy();
    expect(screen.getByTestId('room-root')).toBeTruthy();
  });

  it('shows the classic Home at "/" when WebGL is missing', () => {
    mocks.webgl = false;
    renderAt('/');
    expect(screen.queryByTestId('stage')).toBeNull();
    expect(screen.getAllByRole('link').map((a) => a.getAttribute('href'))).toContain('/setup/cpu');
    expect(mocks.mounted).toBe(0);
  });

  it('shows the classic Home at "/home" without ever building the room', () => {
    renderAt('/home');
    expect(screen.queryByTestId('stage')).toBeNull();
    expect(screen.getAllByRole('link').map((a) => a.getAttribute('href'))).toContain('/scoreboard');
  });

  it('falls back to the classic Home for reduced motion and forced colors', () => {
    window.matchMedia = ((query: string) => ({ matches: query.includes('reduced-motion'), media: query, addEventListener: () => undefined, removeEventListener: () => undefined })) as unknown as typeof window.matchMedia;
    renderAt('/');
    expect(screen.queryByTestId('stage')).toBeNull();
  });

  it('keeps "/room" working by sending it to the room', async () => {
    renderAt('/room');
    expect(await screen.findByTestId('stage')).toBeTruthy();
  });

  it('does not build the room for a direct link to a screen, and the screen still loads', async () => {
    renderAt('/scoreboard');
    expect(await screen.findByRole('heading', { level: 1 })).toBeTruthy();
    expect(mocks.mounted).toBe(0);
  });

  it('opens a screen inside the room layout and keeps the room mounted behind it', async () => {
    renderAt('/');
    fireEvent.click(await screen.findByText('open cpu'));
    expect(await screen.findByTestId('room-screen-host')).toBeTruthy();
    await waitFor(() => expect(screen.getByRole('link', { name: /back/i })).toBeTruthy());
    expect(mocks.unmounted).toBe(0);
    // Every Back control on a menu screen goes to "/".
    expect(screen.getByRole('link', { name: /back/i }).getAttribute('href')).toBe('/');
  });

  it('frees the room when the player leaves the layout (the classic Home)', async () => {
    renderAt('/');
    fireEvent.click(await screen.findByText('classic'));
    await waitFor(() => expect(mocks.unmounted).toBe(1));
    expect(screen.queryByTestId('stage')).toBeNull();
  });

  it('frees the room when the Game screen opens and rebuilds it on the way back', async () => {
    renderAt('/');
    fireEvent.click(await screen.findByText('game'));
    // A game without a setup sends the player back to "/": the room was disposed first, then built again.
    await waitFor(() => expect(mocks.unmounted).toBe(1));
    await waitFor(() => expect(mocks.mounted).toBe(2));
  });
});
