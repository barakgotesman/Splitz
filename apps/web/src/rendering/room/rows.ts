import { AdditiveBlending, BoxGeometry, Color, Euler, InstancedMesh, Matrix4, MeshBasicMaterial, MeshLambertMaterial, PlaneGeometry, Quaternion, Vector3 } from 'three';
import type { BufferGeometry, Material, Object3D, Texture } from 'three';
import { CABINET_TINTS, ROOM_CONFIG } from './config';
import { rowSlot } from './layout';

/** One repeated cabinet: where it stands and the colour of its painted side art and screen. */
interface Placement {
  readonly x: number;
  readonly z: number;
  /** Rotation about the vertical axis so the front faces the aisle. */
  readonly turn: number;
  readonly tint: Color;
  /** Running number of the cabinet, used to vary the button colours. */
  readonly index: number;
}

/** What `buildCabinetRows` hands back. */
export interface CabinetRows {
  /** Every instanced mesh, to add to the scene. */
  readonly meshes: readonly InstancedMesh[];
  /** Geometries and materials created here, to free on dispose. */
  readonly owned: readonly (BufferGeometry | Material)[];
}

/**
 * Works out which wall slots the repeated cabinets fill: every slot of both rows except the ones
 * taken by hand-built machines.
 * @returns The placements.
 */
function fillerPlacements(): Placement[] {
  const taken = new Set(Object.values(ROOM_CONFIG.specials).map((s) => `${s.side}:${s.slot}`));
  const placements: Placement[] = [];
  let n = 0;
  for (const side of [-1, 1]) {
    for (let slot = 0; slot < ROOM_CONFIG.rows.count; slot++) {
      if (taken.has(`${side}:${slot}`)) continue;
      const [x, z] = rowSlot(side, slot);
      // Left-wall cabinets face +x, right-wall cabinets face -x, so both face the aisle.
      placements.push({ x, z, turn: -side * (Math.PI / 2), tint: new Color(CABINET_TINTS[n % CABINET_TINTS.length] ?? '#FFFFFF'), index: n });
      n += 1;
    }
  }
  return placements;
}

/**
 * Builds all the repeated cabinets down both walls as a handful of instanced meshes: one draw
 * call per part (body, upper housing, marquee, screen, panel, buttons, side art, floor glow) for
 * every cabinet at once. Each cabinet gets its own tint for side art, screen, marquee and glow, so
 * the rows read as many different machines. They are scenery: not tappable.
 * @param screenArt - Greyscale game screen art, tinted per cabinet.
 * @param marqueeArt - Greyscale marquee art, tinted per cabinet.
 * @param glow - Soft round glow for the carpet pools.
 * @returns The meshes and what to dispose.
 */
export function buildCabinetRows(screenArt: Texture, marqueeArt: Texture, glow: Texture): CabinetRows {
  const cabinets = fillerPlacements();
  const meshes: InstancedMesh[] = [];
  const owned: (BufferGeometry | Material)[] = [];
  const cabinetMatrix = new Matrix4();
  const localMatrix = new Matrix4();
  const quat = new Quaternion();
  const pos = new Vector3();
  const scale = new Vector3(1, 1, 1);
  const dark = new Color('#161030');

  /**
   * Makes one instanced mesh for a part that appears `per` times on every cabinet.
   * @param geometry - Shape of the part.
   * @param material - Material (already unique to this part).
   * @param per - Instances of the part per cabinet.
   * @param place - Fills the local matrix and colour for instance `i` of the cabinet.
   * @returns Nothing.
   */
  function part(
    geometry: BufferGeometry,
    material: Material,
    per: number,
    place: (i: number, cabinet: Placement, m: Matrix4, color: Color) => void,
  ): void {
    const mesh = new InstancedMesh(geometry, material, cabinets.length * per);
    const color = new Color();
    cabinets.forEach((cabinet, c) => {
      cabinetMatrix.compose(pos.set(cabinet.x, 0, cabinet.z), quat.setFromEuler(new Euler(0, cabinet.turn, 0)), scale);
      for (let i = 0; i < per; i++) {
        place(i, cabinet, localMatrix, color);
        mesh.setMatrixAt(c * per + i, new Matrix4().multiplyMatrices(cabinetMatrix, localMatrix));
        mesh.setColorAt(c * per + i, color);
      }
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.frustumCulled = false;
    meshes.push(mesh);
    owned.push(geometry, material);
  }

  /**
   * Sets a local matrix from a position and a rotation about x.
   * @param m - Matrix to fill.
   * @param x - Local x.
   * @param y - Local y.
   * @param z - Local z.
   * @param rx - Rotation about x.
   * @returns Nothing.
   */
  function at(m: Matrix4, x: number, y: number, z: number, rx = 0): void {
    m.compose(new Vector3(x, y, z), new Quaternion().setFromEuler(new Euler(rx, 0, 0)), scale);
  }

  /**
   * A lit flat-shaded material; each part gets its own so it can be freed with the part.
   * @returns The material.
   */
  function lit(): MeshLambertMaterial {
    return new MeshLambertMaterial({ flatShading: true });
  }
  // Body: dark cabinet in a faintly tinted near-black.
  part(new BoxGeometry(1, 1, 0.9), lit(), 1, (_i, c, m, col) => {
    at(m, 0, 0.5, 0);
    col.copy(dark).lerp(c.tint, 0.14);
  });
  // Upper housing.
  part(new BoxGeometry(1, 1.1, 0.7), lit(), 1, (_i, c, m, col) => {
    at(m, 0, 1.55, -0.1);
    col.copy(dark).lerp(c.tint, 0.1);
  });
  // Marquee box and its bright face.
  part(new BoxGeometry(1, 0.34, 0.72), lit(), 1, (_i, _c, m, col) => {
    at(m, 0, 2.27, -0.1);
    col.set('#0E0A20');
  });
  part(new PlaneGeometry(0.92, 0.27), new MeshBasicMaterial({ map: marqueeArt, toneMapped: false }), 1, (_i, c, m, col) => {
    at(m, 0, 2.27, 0.262);
    col.copy(c.tint);
  });
  // Tilted glowing CRT.
  part(new PlaneGeometry(0.66, 0.58), new MeshBasicMaterial({ map: screenArt, toneMapped: false }), 1, (_i, c, m, col) => {
    at(m, 0, 1.56, 0.262, -0.15);
    col.copy(c.tint);
  });
  // Black control panel sloping towards the player.
  part(new BoxGeometry(1, 0.08, 0.42), lit(), 1, (_i, _c, m, col) => {
    at(m, 0, 1.07, 0.52, 0.3);
    col.set('#07050F');
  });
  // Three round buttons in the cabinet's tint and neighbours.
  part(new BoxGeometry(0.09, 0.05, 0.09), new MeshBasicMaterial({}), 3, (i, c, m, col) => {
    m.compose(new Vector3(-0.22 + i * 0.22, 1.13, 0.55), new Quaternion().setFromEuler(new Euler(0.3, 0, 0)), scale);
    col.set(CABINET_TINTS[(c.index + i * 3 + 1) % CABINET_TINTS.length] ?? '#FFFFFF');
  });
  // Painted side art: a vivid panel on each flank.
  part(new BoxGeometry(0.03, 1.95, 0.66), lit(), 2, (i, c, m, col) => {
    at(m, i === 0 ? -0.515 : 0.515, 1.05, -0.02);
    col.copy(c.tint);
  });
  // Light spilling from the screen onto the carpet.
  part(new PlaneGeometry(1.8, 1.8), new MeshBasicMaterial({ map: glow, transparent: true, depthWrite: false, opacity: 0.5, blending: AdditiveBlending, fog: false }), 1, (_i, c, m, col) => {
    m.compose(new Vector3(0, 0.02, 1.1), new Quaternion().setFromEuler(new Euler(-Math.PI / 2, 0, 0)), scale);
    col.copy(c.tint);
  });
  for (const mesh of meshes) mesh.userData.noPick = true;
  return { meshes, owned };
}

/**
 * Adds the instanced meshes to a parent.
 * @param parent - Group or scene.
 * @param rows - The built rows.
 * @returns Nothing.
 */
export function addRows(parent: Object3D, rows: CabinetRows): void {
  for (const mesh of rows.meshes) parent.add(mesh);
}
