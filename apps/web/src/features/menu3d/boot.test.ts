import { describe, expect, it } from 'vitest';
import { bootStatus } from './boot';
import { MENU3D_CONFIG } from './config';

const { minBootMs, insertCoinMs } = MENU3D_CONFIG;

describe('bootStatus', () => {
  it('shows INSERT COIN first, with an empty bar', () => {
    expect(bootStatus(0, 1, false)).toEqual({ stage: 'insertCoin', progress: 0, done: false });
    expect(bootStatus(insertCoinMs - 1, 1, false).stage).toBe('insertCoin');
  });

  it('never finishes before the minimum boot time, even when everything has loaded', () => {
    const status = bootStatus(minBootMs - 1, 1, false);
    expect(status.done).toBe(false);
    expect(status.stage).toBe('loading');
    expect(status.progress).toBeLessThan(1);
  });

  it('finishes once loaded and the minimum time has passed', () => {
    expect(bootStatus(minBootMs, 1, false)).toEqual({ stage: 'ready', progress: 1, done: true });
  });

  it('waits for the real loading, however long it takes', () => {
    const slow = bootStatus(minBootMs * 5, 0.6, false);
    expect(slow.done).toBe(false);
    expect(slow.progress).toBeCloseTo(0.6);
  });

  it('never shows more than has really loaded', () => {
    for (let t = 0; t <= minBootMs; t += 100) expect(bootStatus(t, 0.3, false).progress).toBeLessThanOrEqual(0.3 + 1e-9);
  });

  it('the bar grows steadily over the minimum time when loading is instant', () => {
    let previous = -1;
    for (let t = insertCoinMs; t < minBootMs; t += 50) {
      const { progress } = bootStatus(t, 1, false);
      expect(progress).toBeGreaterThanOrEqual(previous);
      previous = progress;
    }
  });

  it('fast mode (skip intro or reduced motion) waives the minimum time and the INSERT COIN beat', () => {
    expect(bootStatus(0, 1, true).done).toBe(true);
    expect(bootStatus(0, 0.4, true)).toEqual({ stage: 'loading', progress: 0.4, done: false });
  });

  it('clamps nonsense loading values', () => {
    expect(bootStatus(minBootMs, 7, false).done).toBe(true);
    expect(bootStatus(minBootMs, -1, false).progress).toBe(0);
  });
});
