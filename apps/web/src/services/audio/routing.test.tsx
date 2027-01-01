// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ArcadeButton } from '../../components';
import { SoundToggle } from '../../components/SoundToggle';
import { I18nProvider } from '../../i18n';
import { AudioProvider, RouteMusic } from './AudioProvider';
import { SILENT_PLAYER } from './audioContext';
import { useMusic } from './hooks';
import { createMusicDirector } from './musicDirector';
import { musicForRoute } from './musicForRoute';
import { setSoundOn } from './soundStore';
import type { AudioPlayer, MusicId } from './types';

/**
 * Builds a recording player.
 * @returns The player and what it was asked.
 */
function spy(): { player: AudioPlayer; played: string[]; music: (MusicId | null)[]; muted: boolean[] } {
  const played: string[] = [];
  const music: (MusicId | null)[] = [];
  const muted: boolean[] = [];
  const player: AudioPlayer = {
    ...SILENT_PLAYER,
    play: (id) => void played.push(id),
    playMusic: (track) => void music.push(track),
    setMuted: (value) => void muted.push(value),
  };
  return { player, played, music, muted };
}

/**
 * Lets the director's microtask run.
 * @returns A promise.
 */
async function flush(): Promise<void> {
  await act(async () => {
    await Promise.resolve();
  });
}

describe('musicForRoute', () => {
  it('is silent in the 3D room at / and /room', () => {
    expect(musicForRoute('/')).toBeNull();
    expect(musicForRoute('/room')).toBeNull();
    expect(musicForRoute('/room/')).toBeNull();
  });

  it('plays the game theme on the game screens', () => {
    expect(musicForRoute('/game')).toBe('music_game');
    expect(musicForRoute('/game/online')).toBe('music_game');
  });

  it('plays the menu theme everywhere else, including a room invite link', () => {
    for (const path of ['/setup/cpu', '/setup/2p', '/how-to-play', '/scoreboard', '/join', '/lobby', '/result', '/room/ABCDE']) {
      expect(musicForRoute(path)).toBe('music_menu');
    }
  });
});

describe('music director', () => {
  it('lets an override beat the route, and the route return when it is removed', async () => {
    const applied: (MusicId | null)[] = [];
    const director = createMusicDirector((track) => applied.push(track));
    director.setRoute('music_game');
    const release = director.pushOverride('music_menu');
    await Promise.resolve();
    expect(applied).toEqual(['music_menu']);
    release();
    await Promise.resolve();
    expect(applied).toEqual(['music_menu', 'music_game']);
  });

  it('applies only the final track of a burst of changes', async () => {
    const applied: (MusicId | null)[] = [];
    const director = createMusicDirector((track) => applied.push(track));
    director.setRoute('music_menu');
    await Promise.resolve();
    const release = director.pushOverride(null);
    release();
    director.setRoute('music_menu');
    await Promise.resolve();
    expect(applied).toEqual(['music_menu']);
  });
});

/**
 * A screen that overrides the music.
 * @param props - Component props.
 * @param props.track - The override.
 * @returns Nothing.
 */
function Screen({ track }: { track: MusicId | null | undefined }) {
  useMusic(track);
  return null;
}

describe('AudioProvider', () => {
  afterEach(() => {
    cleanup();
    setSoundOn(true);
  });

  it('follows the route and screen overrides', async () => {
    const { player, music } = spy();
    const { rerender } = render(
      <AudioProvider player={player}>
        <MemoryRouter initialEntries={['/game']}>
          <RouteMusic />
          <Screen track="music_menu" />
        </MemoryRouter>
      </AudioProvider>,
    );
    await flush();
    expect(music.at(-1)).toBe('music_menu');
    rerender(
      <AudioProvider player={player}>
        <MemoryRouter initialEntries={['/game']}>
          <RouteMusic />
          <Screen track={undefined} />
        </MemoryRouter>
      </AudioProvider>,
    );
    await flush();
    expect(music.at(-1)).toBe('music_game');
  });

  it('plays the tap sound for buttons and links, and not for a silent button', () => {
    const { player, played } = spy();
    render(
      <AudioProvider player={player}>
        <MemoryRouter>
          <ArcadeButton>Go</ArcadeButton>
          <ArcadeButton silent>Quiet</ArcadeButton>
          <ArcadeButton disabled>Off</ArcadeButton>
          <ArcadeButton to="/x">Link</ArcadeButton>
          <button type="button" data-sfx="back">
            Back
          </button>
        </MemoryRouter>
      </AudioProvider>,
    );
    fireEvent.click(screen.getByText('Go'));
    expect(played).toEqual(['ui_tap']);
    fireEvent.click(screen.getByText('Quiet'));
    fireEvent.click(screen.getByText('Off'));
    expect(played).toEqual(['ui_tap']);
    fireEvent.click(screen.getByText('Link'));
    fireEvent.click(screen.getByText('Back'));
    expect(played).toEqual(['ui_tap', 'ui_tap', 'ui_back']);
  });

  it('mutes the player from the sound setting and clicks only when unmuting', () => {
    const { player, played, muted } = spy();
    let on = true;
    /**
     * The sound toggle wired to the shared setting.
     * @returns The element.
     */
    const Toggle = () => <SoundToggle soundOn={on} onToggle={() => setSoundOn((on = !on))} />;
    render(
      <I18nProvider>
        <AudioProvider player={player}>
          <Toggle />
        </AudioProvider>
      </I18nProvider>,
    );
    expect(muted.at(-1)).toBe(false);
    const button = screen.getByRole('button');
    fireEvent.click(button);
    expect(muted.at(-1)).toBe(true);
    fireEvent.click(button);
    expect(muted.at(-1)).toBe(false);
    expect(played).toEqual(['ui_toggle', 'ui_toggle']);
  });

  it('is harmless without a provider', () => {
    const spyFn = vi.fn();
    render(
      <MemoryRouter>
        <ArcadeButton onClick={spyFn}>Go</ArcadeButton>
      </MemoryRouter>,
    );
    fireEvent.click(screen.getByText('Go'));
    expect(spyFn).toHaveBeenCalled();
  });
});
