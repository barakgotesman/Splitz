import { useContext, useEffect } from 'react';
import { AudioReactContext } from './audioContext';
import type { MusicDirector } from './musicDirector';
import type { AudioPlayer, MusicId } from './types';

/**
 * Gives a component the audio player. Outside an `AudioProvider` it is a silent player, so
 * nothing needs a provider to render.
 * @returns The player.
 */
export function useAudio(): AudioPlayer {
  return useContext(AudioReactContext).player;
}

/**
 * Declares the music of a screen. It overrides the music of the route while the screen is mounted
 * (pass `undefined` for no override, `null` for silence). Muted sound ignores it.
 * @param track - The track to play, null for none, undefined to leave the route's music alone.
 * @returns Nothing.
 */
export function useMusic(track: MusicId | null | undefined): void {
  const { director } = useContext(AudioReactContext);
  useEffect(() => {
    if (track === undefined) return undefined;
    return director.pushOverride(track);
  }, [director, track]);
}

/**
 * Reads the music director (used by the route follower).
 * @returns The director.
 */
export function useMusicDirector(): MusicDirector {
  return useContext(AudioReactContext).director;
}
