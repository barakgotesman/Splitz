import { useEffect, useMemo } from 'react';
import type { ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import { AudioReactContext } from './audioContext';
import { createAudioPlayer } from './audioPlayer';
import { buttonSoundFor } from './buttonSound';
import { useMusicDirector } from './hooks';
import { createMusicDirector } from './musicDirector';
import { musicForRoute } from './musicForRoute';
import { getSoundOn, subscribeSound } from './soundStore';
import type { AudioPlayer } from './types';

let appPlayer: AudioPlayer | null = null;

/**
 * The one player of the app, created on first use. It is never disposed: React's StrictMode mounts
 * components twice in development, and the player only holds a context and two listeners.
 * @returns The shared player.
 */
function sharedPlayer(): AudioPlayer {
  appPlayer ??= createAudioPlayer();
  return appPlayer;
}

/** Props for `AudioProvider`. */
export interface AudioProviderProps {
  readonly children: ReactNode;
  /** A player to use instead of the shared one (tests). */
  readonly player?: AudioPlayer;
}

/**
 * Mounts the audio service once for the app: follows the saved sound on/off setting (so the
 * toggles mute everything), plays the shared click sound of buttons and links, and shares the
 * player and the music director with `useAudio` and `useMusic`.
 * @param props - Component props.
 * @param props.children - App content.
 * @param props.player - Optional player override.
 * @returns The provider element.
 */
export function AudioProvider({ children, player: given }: AudioProviderProps) {
  const player = useMemo(() => given ?? sharedPlayer(), [given]);
  const value = useMemo(() => ({ player, director: createMusicDirector((track) => player.playMusic(track)) }), [player]);

  useEffect(() => {
    player.setMuted(!getSoundOn());
    const stop = subscribeSound(() => player.setMuted(!getSoundOn()));
    // Bubble phase on the document: the control's own handler (for example the sound toggle) has
    // already run, so a toggle that mutes is silent and one that unmutes clicks.
    /**
     * Plays the click sound of the control that was pressed.
     * @param event - The click.
     * @returns Nothing.
     */
    const onClick = (event: MouseEvent): void => {
      const id = buttonSoundFor(event.target);
      if (id) player.play(id, { detune: id === 'ui_tap' });
    };
    document.addEventListener('click', onClick);
    return () => {
      stop();
      document.removeEventListener('click', onClick);
    };
  }, [player]);

  return <AudioReactContext.Provider value={value}>{children}</AudioReactContext.Provider>;
}

/**
 * Follows the route: plays the menu theme, the game theme, or nothing (the 3D room has its own ambience).
 * Render it inside the router.
 * @returns Nothing (renders no element).
 */
export function RouteMusic() {
  const { pathname } = useLocation();
  const director = useMusicDirector();
  useEffect(() => {
    director.setRoute(musicForRoute(pathname));
  }, [director, pathname]);
  return null;
}
