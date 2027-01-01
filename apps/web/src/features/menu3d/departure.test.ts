// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { consumeDeparture, lastMachine, markDeparture } from './departure';

describe('departure memory', () => {
  afterEach(() => {
    consumeDeparture();
    localStorage.clear();
  });

  it('is empty on a first visit', () => {
    expect(consumeDeparture()).toBeNull();
    expect(lastMachine()).toBeNull();
  });

  it('remembers the machine once, and stores it as the last one used', () => {
    markDeparture('hiScore');
    expect(lastMachine()).toBe('hiScore');
    expect(consumeDeparture()).toBe('hiScore');
    expect(consumeDeparture()).toBeNull();
    expect(lastMachine()).toBe('hiScore');
  });

  it('ignores a stored id that is not a machine', () => {
    localStorage.setItem('splitz.room.lastMachine', JSON.stringify({ version: 1, machine: 'claw' }));
    expect(lastMachine()).toBeNull();
  });
});
