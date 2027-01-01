import { describe, expect, it } from 'vitest';
import { INITIAL_FLOW, flowReducer } from './flow';
import type { FlowEvent, FlowState } from './flow';

/**
 * Runs a list of events through the reducer.
 * @param events - Events in order.
 * @param start - Starting state.
 * @returns The final state.
 */
function run(events: readonly FlowEvent[], start: FlowState = INITIAL_FLOW): FlowState {
  return events.reduce(flowReducer, start);
}

const TAP: FlowEvent = { type: 'tap', machine: 'hero', reducedMotion: false };

describe('flowReducer', () => {
  it('starts idle with nothing chosen', () => {
    expect(INITIAL_FLOW).toEqual({ phase: 'idle', machine: null, fastBoot: false });
  });

  it('goes idle -> flying -> booting -> ui', () => {
    const flying = run([TAP]);
    expect(flying).toEqual({ phase: 'flying', machine: 'hero', fastBoot: false });
    const booting = run([{ type: 'flightDone' }], flying);
    expect(booting.phase).toBe('booting');
    expect(booting.fastBoot).toBe(false);
    expect(run([{ type: 'bootDone' }], booting).phase).toBe('ui');
  });

  it('ignores taps on the other machines', () => {
    for (const machine of ['twoStick', 'hiScore', 'claw'] as const) {
      expect(run([{ type: 'tap', machine, reducedMotion: false }])).toBe(INITIAL_FLOW);
    }
  });

  it('ignores a second tap while it is already running', () => {
    const flying = run([TAP]);
    expect(flowReducer(flying, TAP)).toBe(flying);
  });

  it('ignores events that do not fit the phase', () => {
    expect(run([{ type: 'flightDone' }])).toBe(INITIAL_FLOW);
    expect(run([{ type: 'bootDone' }])).toBe(INITIAL_FLOW);
    expect(run([{ type: 'skip' }])).toBe(INITIAL_FLOW);
    const flying = run([TAP]);
    expect(flowReducer(flying, { type: 'bootDone' })).toBe(flying);
  });

  it('reduced motion cuts straight to booting, with no flight and no minimum boot time', () => {
    const state = run([{ type: 'tap', machine: 'hero', reducedMotion: true }]);
    expect(state).toEqual({ phase: 'booting', machine: 'hero', fastBoot: true });
    expect(run([{ type: 'bootDone' }], state).phase).toBe('ui');
  });

  it('skip intro during the flight jumps to a fast boot', () => {
    const state = run([TAP, { type: 'skip' }]);
    expect(state).toEqual({ phase: 'booting', machine: 'hero', fastBoot: true });
  });

  it('skip intro during the boot waives the minimum time, once', () => {
    const booting = run([TAP, { type: 'flightDone' }]);
    const fast = flowReducer(booting, { type: 'skip' });
    expect(fast).toEqual({ phase: 'booting', machine: 'hero', fastBoot: true });
    expect(flowReducer(fast, { type: 'skip' })).toBe(fast);
  });

  it('skip does nothing once the real UI is showing', () => {
    const ui = run([TAP, { type: 'flightDone' }, { type: 'bootDone' }]);
    expect(flowReducer(ui, { type: 'skip' })).toBe(ui);
  });

  it('back returns to idle from every phase and resets the flags', () => {
    const flying = run([TAP]);
    const booting = run([{ type: 'flightDone' }], flying);
    const ui = run([{ type: 'bootDone' }], booting);
    for (const state of [flying, booting, ui, run([{ type: 'skip' }], flying)]) {
      expect(flowReducer(state, { type: 'back' })).toBe(INITIAL_FLOW);
    }
    expect(flowReducer(INITIAL_FLOW, { type: 'back' })).toBe(INITIAL_FLOW);
  });

  it('can play again after coming back', () => {
    expect(run([TAP, { type: 'back' }, TAP]).phase).toBe('flying');
  });
});
