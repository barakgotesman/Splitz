import type { MusicId } from './types';

/** Decides which track should play from the route's track and screen overrides. */
export interface MusicDirector {
  /** Sets the track of the current route. */
  readonly setRoute: (track: MusicId | null) => void;
  /** Adds a screen override (it beats the route, the latest wins). Returns a function that removes it. */
  readonly pushOverride: (track: MusicId | null) => () => void;
  /** Stops reacting (after the provider unmounts). */
  readonly dispose: () => void;
}

/**
 * Combines the route's music with overrides from screens (for example the Modifier Reveal, which keeps
 * the menu theme while its route would play the game theme). The result is applied in a microtask, so
 * a screen leaving and the route changing in the same render never flicker through a wrong track.
 * @param apply - Called with the track that should play, only when it changed.
 * @returns The director.
 */
export function createMusicDirector(apply: (track: MusicId | null) => void): MusicDirector {
  let route: MusicId | null = null;
  const overrides: { track: MusicId | null }[] = [];
  let queued = false;
  let last: MusicId | null | undefined;
  let disposed = false;

  /**
   * Applies the effective track, if it changed.
   * @returns Nothing.
   */
  function flush(): void {
    queued = false;
    if (disposed) return;
    const top = overrides[overrides.length - 1];
    const effective = top ? top.track : route;
    if (effective === last) return;
    last = effective;
    apply(effective);
  }

  /**
   * Schedules a flush once per burst of changes.
   * @returns Nothing.
   */
  function schedule(): void {
    if (queued) return;
    queued = true;
    queueMicrotask(flush);
  }

  return {
    setRoute: (track) => {
      route = track;
      schedule();
    },
    pushOverride: (track) => {
      const entry = { track };
      overrides.push(entry);
      schedule();
      return () => {
        const index = overrides.indexOf(entry);
        if (index >= 0) overrides.splice(index, 1);
        schedule();
      };
    },
    dispose: () => {
      disposed = true;
    },
  };
}
