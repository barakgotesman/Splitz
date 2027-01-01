import { AdditiveBlending, BufferAttribute, BufferGeometry, CylinderGeometry, Group, Points, PointsMaterial } from 'three';
import type { Texture } from 'three';
import { ROOM_CONFIG } from './config';
import type { Kit } from './kit';

const C = ROOM_CONFIG.colors;

/** The ceiling fittings and the light in the air. */
export interface Ceiling {
  /** Everything to add to the scene. */
  readonly group: Group;
  /** Turns the fan and drifts the dust for the given time. */
  readonly update: (seconds: number) => void;
  /** Frees what the kit does not own. */
  readonly dispose: () => void;
}

/**
 * Builds the things on a real arcade ceiling: conduits and pipes, a slowly turning fan, recessed
 * spotlights with faint beams of light falling from them, and dust floating in those beams.
 * In low-power mode the beams and dust are left out.
 * @param kit - Kit of tools.
 * @param shaft - The light shaft texture.
 * @param lite - True to skip the beams and the dust.
 * @returns The ceiling group.
 */
export function buildCeiling(kit: Kit, shaft: Texture, lite: boolean): Ceiling {
  const { shell } = ROOM_CONFIG;
  const group = new Group();
  const pipe = kit.standard('#2A2A38', 0.5, 0.6);
  const top = shell.height;
  const midZ = (shell.frontZ + shell.backZ) / 2;
  const depth = shell.frontZ - shell.backZ;

  // Conduits running the length of the room and one crossing them.
  for (const x of [-1.6, 1.6]) {
    const run = kit.cylinder(0.05, 0.05, depth, pipe, 8);
    run.rotation.x = Math.PI / 2;
    run.position.set(x, top - 0.15, midZ);
    group.add(run);
  }
  const cross = kit.cylinder(0.04, 0.04, shell.halfWidth * 2, pipe, 8);
  cross.rotation.z = Math.PI / 2;
  cross.position.set(0, top - 0.22, 0.6);
  group.add(cross);

  // Ceiling fan: a hub on a rod and four blades, turning.
  const fan = new Group();
  fan.position.set(0, top - 0.5, -1.2);
  group.add(fan);
  const rod = kit.cylinder(0.02, 0.02, 0.4, pipe, 6);
  rod.position.set(0, 0.25, 0);
  fan.add(rod);
  const hub = kit.cylinder(0.12, 0.12, 0.1, kit.standard('#1A1A26', 0.4, 0.5), 10);
  fan.add(hub);
  const blades = new Group();
  fan.add(blades);
  for (let i = 0; i < 4; i++) {
    const arm = new Group();
    arm.rotation.y = (i * Math.PI) / 2;
    const blade = kit.box(0.7, 0.02, 0.16, kit.lambert('#3A2A4A'));
    blade.position.set(0.5, 0, 0);
    blade.rotation.z = 0.08;
    arm.add(blade);
    blades.add(arm);
  }

  // Recessed spots with a beam each.
  const beamCylinders: CylinderGeometry[] = [];
  const spots: readonly [number, number, string][] = [[-1.0, 3.8, C.warm], [1.0, 0.2, '#BFD8FF'], [-0.8, -2.6, C.warm], [1.1, -3.6, '#FFC0E0']];
  for (const [x, z, color] of spots) {
    const can = kit.cylinder(0.1, 0.13, 0.16, kit.standard('#15121F', 0.4, 0.6), 10);
    can.position.set(x, top - 0.08, z);
    group.add(can);
    const lens = kit.cylinder(0.09, 0.09, 0.02, kit.basic('#FFF2D8'), 10);
    lens.position.set(x, top - 0.17, z);
    group.add(lens);
    if (lite) continue;
    const cone = new CylinderGeometry(0.09, 0.85, top - 0.2, 20, 1, true);
    beamCylinders.push(cone);
    const beam = kit.shaped(`beam${x}${z}`, () => cone, kit.textured(shaft, { additive: true, opacity: 0.32, color, fog: false }));
    beam.position.set(x, (top - 0.2) / 2, z);
    beam.renderOrder = 4;
    beam.userData.noPick = true;
    group.add(beam);
  }

  // Dust motes hanging in the air of the aisle.
  const count = lite ? 0 : 140;
  const positions = new Float32Array(count * 3);
  const seeds = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const a = Math.sin(i * 12.9898) * 43758.5453;
    const b = Math.sin(i * 78.233) * 24634.6345;
    const c = Math.sin(i * 37.719) * 12543.113;
    seeds[i * 3] = a - Math.floor(a);
    seeds[i * 3 + 1] = b - Math.floor(b);
    seeds[i * 3 + 2] = c - Math.floor(c);
  }
  const dustGeometry = new BufferGeometry();
  dustGeometry.setAttribute('position', new BufferAttribute(positions, 3));
  const dustMaterial = new PointsMaterial({ color: '#FFE9C8', size: 0.035, transparent: true, opacity: 0.55, depthWrite: false, blending: AdditiveBlending, sizeAttenuation: true });
  const dust = new Points(dustGeometry, dustMaterial);
  dust.frustumCulled = false;
  if (count > 0) group.add(dust);

  return {
    group,
    update: (t) => {
      blades.rotation.y = t * 1.6;
      for (let i = 0; i < count; i++) {
        const sx = seeds[i * 3] ?? 0;
        const sy = seeds[i * 3 + 1] ?? 0;
        const sz = seeds[i * 3 + 2] ?? 0;
        positions[i * 3] = (sx - 0.5) * 3.2 + Math.sin(t * 0.13 + sz * 6.28) * 0.25;
        positions[i * 3 + 1] = 0.4 + ((sy * 3 + t * 0.03 * (0.5 + sz)) % 1) * 3;
        positions[i * 3 + 2] = -4.5 + sz * 9 + Math.cos(t * 0.11 + sx * 6.28) * 0.25;
      }
      (dustGeometry.getAttribute('position') as BufferAttribute).needsUpdate = true;
    },
    dispose: () => {
      dustGeometry.dispose();
      dustMaterial.dispose();
      for (const g of beamCylinders) g.dispose();
    },
  };
}
