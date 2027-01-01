import type { MachineId } from '../../rendering/room';

/** The four stages of the menu: resting, flying to the screen, booting the screen, real UI showing. */
export type FlowPhase = 'idle' | 'flying' | 'booting' | 'ui';

/** The whole state of the menu flow. */
export interface FlowState {
  readonly phase: FlowPhase;
  /** The machine being played, or null while idle. */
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
  | { readonly type: 'back' };

/** The state the menu starts in. */
export const INITIAL_FLOW: FlowState = { phase: 'idle', machine: null, fastBoot: false };

/**
 * The menu state machine: idle -> flying -> booting -> ui, and back to idle from anywhere.
 * Only the hero cabinet starts the flow in this prototype. Reduced motion cuts the flight
 * (idle -> booting directly) and skips the boot's minimum time; "skip intro" jumps past the
 * flight and waives the minimum time. Events that make no sense in the current phase are ignored.
 * @param state - Current state.
 * @param event - What happened.
 * @returns The next state (the same object when nothing changes).
 */
export function flowReducer(state: FlowState, event: FlowEvent): FlowState {
  switch (event.type) {
    case 'tap':
      if (state.phase !== 'idle' || event.machine !== 'hero') return state;
      return event.reducedMotion
        ? { phase: 'booting', machine: event.machine, fastBoot: true }
        : { phase: 'flying', machine: event.machine, fastBoot: false };
    case 'flightDone':
      return state.phase === 'flying' ? { ...state, phase: 'booting' } : state;
    case 'skip':
      if (state.phase === 'flying') return { ...state, phase: 'booting', fastBoot: true };
      if (state.phase === 'booting' && !state.fastBoot) return { ...state, fastBoot: true };
      return state;
    case 'bootDone':
      return state.phase === 'booting' ? { ...state, phase: 'ui' } : state;
    case 'back':
      return state.phase === 'idle' ? state : INITIAL_FLOW;
  }
}
