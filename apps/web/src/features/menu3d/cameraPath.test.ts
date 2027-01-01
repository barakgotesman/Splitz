import { describe, expect, it } from 'vitest';
import { ROOM_CONFIG } from '../../rendering/room/config';
import { heroScreenTarget, machineScreenTarget } from '../../rendering/room/layout';
import { MACHINE_IDS } from '../../rendering/room/types';
import { MENU3D_CONFIG } from './config';
import { easeInOutCubic, flightPose, idlePose, screenExtent, screenFillPose, yawPose, yawToMachine } from './cameraPath';

const TARGET = heroScreenTarget();
/** Portrait phone, desktop landscape, ultrawide and a square window. */
const ASPECTS: readonly (readonly [string, number])[] = [
  ['phone 390x844', 390 / 844],
  ['desktop 1440x900', 1440 / 900],
  ['wide 1920x1080', 1920 / 1080],
  ['square', 1],
];

describe('easeInOutCubic', () => {
  it('starts at 0, ends at 1, is 0.5 in the middle and never leaves [0, 1]', () => {
    expect(easeInOutCubic(0)).toBe(0);
    expect(easeInOutCubic(1)).toBe(1);
    expect(easeInOutCubic(0.5)).toBeCloseTo(0.5);
    expect(easeInOutCubic(-3)).toBe(0);
    expect(easeInOutCubic(7)).toBe(1);
  });

  it('is slow at the ends and fast in the middle', () => {
    expect(easeInOutCubic(0.1)).toBeLessThan(0.1);
    expect(easeInOutCubic(0.9)).toBeGreaterThan(0.9);
  });
});

describe('flightPose endpoints', () => {
  it.each(ASPECTS)('starts at the idle pose and ends at the screen-filling pose (%s)', (_name, aspect) => {
    const start = flightPose(TARGET, aspect, 0);
    const end = flightPose(TARGET, aspect, 1);
    const idle = idlePose(aspect);
    const fill = screenFillPose(TARGET, aspect);
    for (let i = 0; i < 3; i++) {
      expect(start.position[i]).toBeCloseTo(idle.position[i] as number, 9);
      expect(end.position[i]).toBeCloseTo(fill.position[i] as number, 9);
      expect(end.lookAt[i]).toBeCloseTo(fill.lookAt[i] as number, 9);
    }
    expect(start.fov).toBeCloseTo(MENU3D_CONFIG.camera.idleFov);
    expect(end.fov).toBeCloseTo(MENU3D_CONFIG.camera.endFov);
  });

  it('narrows the field of view monotonically', () => {
    let previous = Infinity;
    for (let i = 0; i <= 20; i++) {
      const { fov } = flightPose(TARGET, 0.5, i / 20);
      expect(fov).toBeLessThanOrEqual(previous + 1e-9);
      previous = fov;
    }
  });

  it('keeps the up vector a unit vector all the way', () => {
    for (let i = 0; i <= 10; i++) {
      const { up } = flightPose(TARGET, 0.5, i / 10);
      expect(Math.hypot(up[0], up[1], up[2])).toBeCloseTo(1, 6);
    }
  });

  it('ends exactly in front of the screen, looking at its centre along its normal', () => {
    const end = screenFillPose(TARGET, 0.5);
    const toCamera = [end.position[0] - TARGET.center[0], end.position[1] - TARGET.center[1], end.position[2] - TARGET.center[2]];
    const length = Math.hypot(...toCamera);
    for (let i = 0; i < 3; i++) expect((toCamera[i] as number) / length).toBeCloseTo(TARGET.normal[i] as number, 9);
    expect(end.lookAt).toEqual(TARGET.center);
  });
});

describe('screen-filling pose covers the viewport', () => {
  it.each(ASPECTS)('the screen rectangle exactly fills one axis and covers the other (%s)', (_name, aspect) => {
    const extent = screenExtent(screenFillPose(TARGET, aspect), TARGET, aspect);
    const width = extent.maxX - extent.minX;
    const height = extent.maxY - extent.minY;
    // Both axes cover the viewport (NDC spans 2) ...
    expect(width).toBeGreaterThanOrEqual(2 - 1e-6);
    expect(height).toBeGreaterThanOrEqual(2 - 1e-6);
    // ... and the tighter axis fits exactly, so no room shows at the edges and nothing more is cropped than needed.
    expect(Math.min(width, height)).toBeCloseTo(2, 6);
    expect(extent.minX + extent.maxX).toBeCloseTo(0, 6);
    expect(extent.minY + extent.maxY).toBeCloseTo(0, 6);
  });

  it('crops the width on a tall phone and the height on a wide desktop', () => {
    const phone = screenExtent(screenFillPose(TARGET, 390 / 844), TARGET, 390 / 844);
    const desktop = screenExtent(screenFillPose(TARGET, 1.6), TARGET, 1.6);
    expect(phone.maxY - phone.minY).toBeCloseTo(2, 6);
    expect(phone.maxX - phone.minX).toBeGreaterThan(2);
    expect(desktop.maxX - desktop.minX).toBeCloseTo(2, 6);
    expect(desktop.maxY - desktop.minY).toBeGreaterThan(2);
  });

  it('does not cover the viewport at idle (the room is visible)', () => {
    const extent = screenExtent(idlePose(0.5), TARGET, 0.5);
    expect(extent.maxX - extent.minX).toBeLessThan(2);
  });
});

describe('idlePose', () => {
  it('backs off further on a narrow viewport so the cabinet still fits the width', () => {
    expect(idlePose(0.15).position[2]).toBeGreaterThan(idlePose(1.78).position[2]);
  });

  it('never stands closer than the configured minimum', () => {
    const heroZ = ROOM_CONFIG.heroPosition[2];
    expect(idlePose(5).position[2] - heroZ).toBeGreaterThanOrEqual(MENU3D_CONFIG.camera.idleMinDistance - 1e-9);
  });
});

describe('every machine has its own flight', () => {
  const VIEWPORTS: readonly (readonly [string, number])[] = [
    ['390x844', 390 / 844],
    ['844x390', 844 / 390],
    ['1440x900', 1440 / 900],
  ];
  for (const machine of MACHINE_IDS) {
    it.each(VIEWPORTS)(`${machine}: the flight ends with the screen covering the viewport (%s)`, (_name, aspect) => {
      const target = machineScreenTarget(machine);
      const end = flightPose(target, aspect, 1);
      const extent = screenExtent(end, target, aspect);
      expect(extent.maxX - extent.minX).toBeGreaterThanOrEqual(2 - 1e-6);
      expect(extent.maxY - extent.minY).toBeGreaterThanOrEqual(2 - 1e-6);
      // The camera stays inside the room.
      expect(Math.abs(end.position[0])).toBeLessThan(ROOM_CONFIG.shell.halfWidth);
      expect(end.position[2]).toBeGreaterThan(ROOM_CONFIG.shell.backZ);
    });
  }

  it('the side machines face the aisle', () => {
    expect(machineScreenTarget('twoStick').normal[0]).toBeCloseTo(1);
    expect(machineScreenTarget('online').normal[0]).toBeCloseTo(-1);
  });

  it('starts from a turned view and comes back to it', () => {
    const from = idlePose(0.46, -0.5);
    const start = flightPose(machineScreenTarget('twoStick'), 0.46, 0, from);
    for (let i = 0; i < 3; i++) expect(start.lookAt[i]).toBeCloseTo(from.lookAt[i] as number, 9);
  });

  it('looks left for left machines and right for right ones, within the limit', () => {
    expect(yawToMachine('twoStick', 0.46)).toBeLessThan(0);
    expect(yawToMachine('online', 0.46)).toBeGreaterThan(0);
    expect(yawToMachine('hero', 0.46)).toBeCloseTo(0);
    for (const id of MACHINE_IDS) expect(Math.abs(yawToMachine(id, 0.46))).toBeLessThanOrEqual(MENU3D_CONFIG.look.maxYaw);
  });

  it('turning keeps the eye where it is', () => {
    const base = idlePose(0.46);
    expect(yawPose(base, 0.4).position).toEqual(base.position);
    expect(yawPose(base, 0)).toBe(base);
  });
});
