import { describe, expect, it } from 'vitest';
import { pickMachine, toNdc } from './pick';

describe('pickMachine', () => {
  it('returns null when nothing was hit', () => {
    expect(pickMachine([])).toBeNull();
  });

  it('returns the machine of a single hit, body or screen alike', () => {
    expect(pickMachine([{ distance: 3, machine: 'hero' }])).toBe('hero');
    expect(pickMachine([{ distance: 2.4, machine: 'hero' }, { distance: 2.6, machine: 'hero' }])).toBe('hero');
  });

  it('picks the nearest machine when several are in the ray', () => {
    const hits = [
      { distance: 9, machine: 'kiosk' as const },
      { distance: 4, machine: 'twoStick' as const },
      { distance: 6, machine: 'hero' as const },
    ];
    expect(pickMachine(hits)).toBe('twoStick');
  });

  it('ignores hits that belong to no machine, however near', () => {
    const hits = [
      { distance: 0.5, machine: null },
      { distance: 5, machine: 'hiScore' as const },
    ];
    expect(pickMachine(hits)).toBe('hiScore');
    expect(pickMachine([{ distance: 1, machine: null }])).toBeNull();
  });
});

describe('toNdc', () => {
  it('maps the corners and the middle, with y pointing up', () => {
    expect(toNdc(0, 0, 200, 100)).toEqual([-1, 1]);
    expect(toNdc(200, 100, 200, 100)).toEqual([1, -1]);
    const middle = toNdc(100, 50, 200, 100);
    expect(middle?.[0]).toBeCloseTo(0);
    expect(middle?.[1]).toBeCloseTo(0);
  });

  it('returns null for a canvas without size', () => {
    expect(toNdc(5, 5, 0, 100)).toBeNull();
    expect(toNdc(5, 5, 100, 0)).toBeNull();
  });
});
