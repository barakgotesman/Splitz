import { describe, expect, it } from 'vitest';
import { MACHINE_IDS } from '../../rendering/room';
import { INITIAL_FLOW, flowReducer, initialFlow } from './flow';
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

  it('any of the five machines starts the flow', () => {
    for (const machine of MACHINE_IDS) {
      expect(run([{ type: 'tap', machine, reducedMotion: false }])).toEqual({ phase: 'flying', machine, fastBoot: false });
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

  it('back cancels the flight and the boot, but not an open screen', () => {
    const flying = run([TAP]);
    const booting = run([{ type: 'flightDone' }], flying);
    const ui = run([{ type: 'bootDone' }], booting);
    for (const state of [flying, booting, run([{ type: 'skip' }], flying)]) {
      expect(flowReducer(state, { type: 'back' })).toBe(INITIAL_FLOW);
    }
    expect(flowReducer(ui, { type: 'back' })).toBe(ui);
    expect(flowReducer(INITIAL_FLOW, { type: 'back' })).toBe(INITIAL_FLOW);
  });

  it('plays the way back: ui -> returning -> idle, keeping the machine until it is done', () => {
    const ui = run([{ type: 'tap', machine: 'online', reducedMotion: false }, { type: 'flightDone' }, { type: 'bootDone' }]);
    const returning = flowReducer(ui, { type: 'routeLeft', reducedMotion: false });
    expect(returning).toEqual({ phase: 'returning', machine: 'online', fastBoot: false });
    expect(flowReducer(returning, { type: 'returnDone' })).toBe(INITIAL_FLOW);
  });

  it('cuts the way back with reduced motion, and skip ends it', () => {
    const ui = run([TAP, { type: 'flightDone' }, { type: 'bootDone' }]);
    expect(flowReducer(ui, { type: 'routeLeft', reducedMotion: true })).toBe(INITIAL_FLOW);
    const returning = flowReducer(ui, { type: 'routeLeft', reducedMotion: false });
    expect(flowReducer(returning, { type: 'skip' })).toBe(INITIAL_FLOW);
  });

  it('starts on the way back when the player returns from a machine', () => {
    expect(initialFlow('hiScore', false)).toEqual({ phase: 'returning', machine: 'hiScore', fastBoot: false });
    expect(initialFlow('hiScore', true)).toBe(INITIAL_FLOW);
    expect(initialFlow(null, false)).toBe(INITIAL_FLOW);
  });

  it('shows a screen without a flight when the route moves there while idle', () => {
    expect(flowReducer(INITIAL_FLOW, { type: 'routeEntered', machine: 'kiosk' }).phase).toBe('ui');
    expect(flowReducer(run([TAP]), { type: 'routeEntered', machine: 'kiosk' }).phase).toBe('flying');
  });

  it('ignores return events outside their phase', () => {
    expect(flowReducer(INITIAL_FLOW, { type: 'routeLeft', reducedMotion: false })).toBe(INITIAL_FLOW);
    expect(flowReducer(INITIAL_FLOW, { type: 'returnDone' })).toBe(INITIAL_FLOW);
  });

  it('can play again after coming back', () => {
    expect(run([TAP, { type: 'back' }, TAP]).phase).toBe('flying');
  });
});
