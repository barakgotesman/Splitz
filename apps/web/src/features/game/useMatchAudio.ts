import { useEffect, useRef } from 'react';
import type { ModifierId } from '@splitz/shared';
import { useAudio, useMusic } from '../../services/audio';
import { matchStartCues } from './soundCues';

/**
 * The sound around the start of a match, shared by the local and online Game screens. While the
 * Modifier Reveal is showing the menu theme keeps playing (the route would start the game theme);
 * when the match begins (after ENTER ARENA, or at once when there is no reveal) the start jingle plays once.
 * @param revealing - True while the Modifier Reveal is on screen.
 * @param modifier - The match's modifier.
 * @returns Nothing.
 */
export function useMatchAudio(revealing: boolean, modifier: ModifierId): void {
  const audio = useAudio();
  const started = useRef(false);
  useMusic(revealing ? 'music_menu' : undefined);
  useEffect(() => {
    if (revealing || started.current) return;
    started.current = true;
    audio.playCues(matchStartCues(modifier));
  }, [revealing, modifier, audio]);
}
