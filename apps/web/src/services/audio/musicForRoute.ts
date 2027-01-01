import type { MusicId } from './types';

/** Routes where the game theme plays. */
const GAME_ROUTES: readonly string[] = ['/game', '/game/online'];

/** Routes that own their sound: the 3D arcade room has its own ambience, so the player stays silent. */
const OWN_SOUND_ROUTES: readonly string[] = ['/', '/room'];

/**
 * Chooses the music of a route. The 3D room at `/` and `/room` returns null (it plays its own
 * ambience); the Game and Online Game screens use the game theme; every other screen uses the menu theme.
 * @param pathname - The router pathname, for example "/setup/cpu".
 * @returns The track id, or null when the player must be silent.
 */
export function musicForRoute(pathname: string): MusicId | null {
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  if (OWN_SOUND_ROUTES.includes(path)) return null;
  if (GAME_ROUTES.includes(path)) return 'music_game';
  return 'music_menu';
}
