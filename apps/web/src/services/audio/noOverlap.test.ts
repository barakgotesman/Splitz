import { describe, expect, it } from 'vitest';
import { MENU3D_CONFIG } from '../../features/menu3d/config';
import { musicForRoute } from './musicForRoute';

describe('room sound and menu music never play together', () => {
  it('has no menu or game music on the room itself', () => {
    expect(musicForRoute('/')).toBeNull();
    expect(musicForRoute('/room')).toBeNull();
  });

  it('plays menu music on every screen that opens over the room', () => {
    for (const path of ['/setup/cpu', '/setup/2p', '/join', '/scoreboard', '/how-to-play']) {
      expect(musicForRoute(path), path).toBe('music_menu');
    }
  });

  it('silences the room fully while such a screen is open', () => {
    // Any level above zero would play the room ambience under the menu theme.
    expect(MENU3D_CONFIG.duck.level).toBe(0);
  });
});
