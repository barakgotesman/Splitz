import { describe, expect, it } from 'vitest';
import { MENU3D_CONFIG } from './config';
import { LOOK_REST, clampYaw, dragLook, dragToYaw, glideLook, horizontalFov, releaseLook, stepInertia } from './look';

const MAX = MENU3D_CONFIG.look.maxYaw;

describe('look around', () => {
  it('turns against the finger: dragging right looks left', () => {
    expect(dragToYaw(100, 400, 1)).toBeCloseTo(-0.25);
    expect(dragToYaw(-100, 400, 1)).toBeCloseTo(0.25);
    expect(dragToYaw(10, 0, 1)).toBe(0);
  });

  it('never turns past the limit', () => {
    expect(clampYaw(9)).toBe(MAX);
    expect(dragLook(LOOK_REST, -9).yaw).toBe(-MAX);
  });

  it('a fling keeps turning, slows down, and stops', () => {
    let state = releaseLook(LOOK_REST, -1, 390, horizontalFov(50, 0.46));
    expect(state.velocity).toBeGreaterThan(0);
    for (let i = 0; i < 300 && state.velocity !== 0; i++) state = stepInertia(state, 16);
    expect(state.velocity).toBe(0);
    expect(state.yaw).toBeGreaterThan(0);
  });

  it('a slow release does not fling, and a fling stops dead at the limit', () => {
    expect(releaseLook(LOOK_REST, 0.00001, 390, 1).velocity).toBe(0);
    const hit = stepInertia({ yaw: MAX - 0.001, velocity: 0.01 }, 16);
    expect(hit).toEqual({ yaw: MAX, velocity: 0 });
  });

  it('glides onto a target and stops exactly there', () => {
    let state = LOOK_REST;
    for (let i = 0; i < 200; i++) state = glideLook(state, -0.5, 16);
    expect(state.yaw).toBe(-0.5);
  });
});
