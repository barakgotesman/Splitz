import { describe, expect, it } from 'vitest';
import { syncRoute } from './routeSync';
import type { RouteSyncState } from './routeSync';

const FRESH: RouteSyncState = { leftRoom: false };

describe('syncRoute', () => {
  it('does nothing while the room rests at its own path', () => {
    expect(syncRoute(FRESH, false, true, true, false)).toEqual({ state: FRESH, action: 'none' });
  });

  it('does not treat the moment the screen opens as a return (the path is still the room)', () => {
    expect(syncRoute(FRESH, true, false, true, false).action).toBe('none');
  });

  it('remembers that the route left the room while a screen is open', () => {
    const next = syncRoute(FRESH, true, false, false, true);
    expect(next).toEqual({ state: { leftRoom: true }, action: 'none' });
  });

  it('plays the way out when the route comes back to the room after leaving it', () => {
    const next = syncRoute({ leftRoom: true }, true, false, true, false);
    expect(next.action).toBe('playReturn');
    expect(next.state.leftRoom).toBe(false);
  });

  it('shows a screen without a flight when the route moves to one while the room rests', () => {
    expect(syncRoute(FRESH, false, true, false, true).action).toBe('enterScreen');
  });

  it('forgets a half-finished trip when the flow leaves the screen phase', () => {
    expect(syncRoute({ leftRoom: true }, false, false, true, false).state.leftRoom).toBe(false);
  });
});
