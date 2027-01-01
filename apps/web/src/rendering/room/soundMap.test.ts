import { describe, expect, it } from 'vitest';
import { ROOM_CONFIG } from './config';
import { CROWD } from './crowdConfig';
import { mixCutoff, pickWeighted, roomSoundMap } from './soundMap';

describe('roomSoundMap', () => {
  const map = roomSoundMap();

  it('gives every repeated cabinet the loop of its game, inside the room', () => {
    expect(map.loops.length).toBeGreaterThan(8);
    const { shell } = ROOM_CONFIG;
    for (const loop of map.loops) {
      expect(loop.sound).toMatch(/^game_(shooter|platformer|puzzle|racer|fighter)$/);
      expect(Math.abs(loop.x)).toBeLessThanOrEqual(shell.halfWidth);
      expect(loop.z).toBeGreaterThan(shell.backZ);
      expect(loop.z).toBeLessThan(shell.frontZ);
    }
  });

  it('has an event spot for every person who makes noise, and none for the walker', () => {
    const noisy = CROWD.filter((p) => p.role !== 'walker').length;
    // One spot per noisy person, plus the pinball machine itself.
    expect(map.spots.length).toBe(noisy + 1);
    for (const spot of map.spots) expect(spot.sounds.length).toBeGreaterThan(0);
  });

  it('puts the hero speaker in front of the hero cabinet', () => {
    expect(map.hero.z).toBeGreaterThan(ROOM_CONFIG.heroPosition[2]);
  });
});

describe('pickWeighted', () => {
  const sounds = [['a', 1], ['b', 3]] as const;

  it('follows the weights', () => {
    expect(pickWeighted(sounds, 0)).toBe('a');
    expect(pickWeighted(sounds, 0.24)).toBe('a');
    expect(pickWeighted(sounds, 0.26)).toBe('b');
    expect(pickWeighted(sounds, 0.999)).toBe('b');
  });

  it('returns null for an empty or zero-weight list', () => {
    expect(pickWeighted([], 0.5)).toBeNull();
    expect(pickWeighted([['a', 0]], 0.5)).toBeNull();
  });
});

describe('mixCutoff', () => {
  it('opens as the listener nears the screen and stays within the audible range', () => {
    let previous = 0;
    for (const distance of [12, 9, 7, 5, 3, 1.5, 1, 0]) {
      const cutoff = mixCutoff(distance);
      expect(cutoff).toBeGreaterThanOrEqual(previous);
      previous = cutoff;
    }
    expect(mixCutoff(20)).toBeCloseTo(1500);
    expect(mixCutoff(0)).toBeCloseTo(16000);
  });
});
