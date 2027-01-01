import type { MachineId } from '../../rendering/room';

/**
 * The stages of the menu: resting, flying to a machine's screen, booting that screen, the real
 * screen showing (the room is paused), and the way back (the screen switches off, the camera pulls out).
 */
export type FlowPhase = 'idle' | 'flying' | 'booting' | 'ui' | 'returning';

/** The whole state of the menu flow. */
export interface FlowState {
  readonly phase: FlowPhase;
  /** The machine being used, or null while idle. */
  readonly machine: MachineId | null;
  /** True when the player chose to skip the intro: the boot then waives its minimum time. */
  readonly fastBoot: boolean;
}

/** Things that can happen to the flow. */
export type FlowEvent =
  | { readonly type: 'tap'; readonly machine: MachineId; readonly reducedMotion: boolean }
  | { readonly type: 'flightDone' }
  | { readonly type: 'bootDone' }
  | { readonly type: 'skip' }
  | { readonly type: 'back' }
  /** The route moved to a machine's screen without the flight (browser forward, or a link). */
  | { readonly type: 'routeEntered'; readonly machine: MachineId }
  /** The route came back to the room while a screen was open (its Back or Home control). */
  | { readonly type: 'routeLeft'; readonly reducedMotion: boolean }
  | { readonly type: 'returnDone' };

/** The state the menu starts in on a first visit. */
export const INITIAL_FLOW: FlowState = { phase: 'idle', machine: null, fastBoot: false };

/**
 * The state the menu starts in. Coming back from a screen (a machine is remembered) starts on the
 * way back, so the room plays the reverse of the fly-in; otherwise it rests at the doorway.
 * @param returningFrom - The machine the player just left, or null on a first visit.
 * @param reducedMotion - True to cut instead of playing the reverse.
 * @returns The first state.
 */
export function initialFlow(returningFrom: MachineId | null, reducedMotion: boolean): FlowState {
  if (returningFrom === null || reducedMotion) return INITIAL_FLOW;
  return { phase: 'returning', machine: returningFrom, fastBoot: false };
}

/**
 * The menu state machine: idle -> flying -> booting -> ui -> returning -> idle. Any machine starts
 * it. Reduced motion cuts the flight (idle -> booting directly) and the way back (ui -> idle) and
 * skips the boot's minimum time; "skip intro" jumps past the flight, the boot's minimum time or
 * the way back. Going back from the flight or the boot returns to idle. Events that make no sense
 * in the current phase are ignored and the same object is returned.
 * @param state - Current state.
 * @param event - What happened.
 * @returns The next state (the same object when nothing changes).
 */
export function flowReducer(state: FlowState, event: FlowEvent): FlowState {
  switch (event.type) {
    case 'tap':
      if (state.phase !== 'idle') return state;
      return event.reducedMotion
        ? { phase: 'booting', machine: event.machine, fastBoot: true }
        : { phase: 'flying', machine: event.machine, fastBoot: false };
    case 'flightDone':
      return state.phase === 'flying' ? { ...state, phase: 'booting' } : state;
    case 'skip':
      if (state.phase === 'flying') return { ...state, phase: 'booting', fastBoot: true };
      if (state.phase === 'booting' && !state.fastBoot) return { ...state, fastBoot: true };
      if (state.phase === 'returning') return INITIAL_FLOW;
      return state;
    case 'bootDone':
      return state.phase === 'booting' ? { ...state, phase: 'ui' } : state;
    case 'back':
      return state.phase === 'flying' || state.phase === 'booting' ? INITIAL_FLOW : state;
    case 'routeEntered':
      return state.phase === 'idle' ? { phase: 'ui', machine: event.machine, fastBoot: true } : state;
    case 'routeLeft':
      if (state.phase !== 'ui') return state;
      return event.reducedMotion ? INITIAL_FLOW : { ...state, phase: 'returning', fastBoot: false };
    case 'returnDone':
      return state.phase === 'returning' ? INITIAL_FLOW : state;
  }
}
