/** What the route-sync check remembers between renders. */
export interface RouteSyncState {
  /** True once the route has moved away from the room while a screen was open. */
  readonly leftRoom: boolean;
}

/** What the route-sync check tells the room to do. */
export type RouteSyncAction = 'none' | 'playReturn' | 'enterScreen';

/**
 * Keeps the room and the route in step. While a machine's screen is open the route is that
 * screen; when it becomes the room's own path again (Back, Home, browser back) the room plays the
 * way out. The route is still the room's own path at the very moment the screen opens, so a
 * return only counts after the route has really left it first.
 * @param state - What was remembered.
 * @param phaseIsUi - True while a machine's screen is open.
 * @param phaseIsIdle - True while the room rests.
 * @param atRoom - True when the current path is the room itself.
 * @param onScreenOf - True when the current path is a machine's screen.
 * @returns The new memory and what to do.
 */
export function syncRoute(state: RouteSyncState, phaseIsUi: boolean, phaseIsIdle: boolean, atRoom: boolean, onScreenOf: boolean): { readonly state: RouteSyncState; readonly action: RouteSyncAction } {
  if (phaseIsUi) {
    if (!atRoom) return { state: { leftRoom: true }, action: 'none' };
    return state.leftRoom ? { state: { leftRoom: false }, action: 'playReturn' } : { state, action: 'none' };
  }
  // A route that moved to a machine's screen while the room was resting (browser forward) shows it without a flight.
  if (phaseIsIdle && onScreenOf) return { state: { leftRoom: true }, action: 'enterScreen' };
  return { state: { leftRoom: false }, action: 'none' };
}
