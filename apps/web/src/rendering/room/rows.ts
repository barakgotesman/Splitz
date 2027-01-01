import {
  AdditiveBlending,
  BoxGeometry,
  Color,
  CylinderGeometry,
  Euler,
  InstancedMesh,
  Matrix4,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  Quaternion,
  SphereGeometry,
  Vector3,
} from 'three';
import type { BufferGeometry, Material, Object3D, Texture } from 'three';
import { CABINET_TINTS, RESERVED_SLOTS, ROOM_CONFIG } from './config';
import { GAME_KINDS } from './games';
import type { GameKind } from './games';
import { rowSlot } from './layout';

/** One repeated cabinet: where it stands, what it plays and how it is painted. */
interface Placement {
  readonly x: number;
  readonly z: number;
  /** Rotation about the vertical axis so the front faces the aisle. */
  readonly turn: number;
  readonly tint: Color;
  /** Running number of the cabinet, used to vary the button colours. */
  readonly index: number;
  /** Which game its screen plays. */
  readonly game: GameKind;
  /** Which side-art design it wears. */
  readonly art: number;
}

/** The textures the rows need. */
export interface RowTextures {
  /** Live game screens by game. */
  readonly games: Readonly<Record<GameKind, Texture>>;
  /** Side-art designs. */
  readonly sideArt: readonly Texture[];
  /** Greyscale marquee art, tinted per cabinet. */
  readonly marqueeArt: Texture;
  /** Marquee bulb strip (its offset is animated by the renderer). */
  readonly bulbs: Texture;
  /** CRT glare highlight. */
  readonly glare: Texture;
  /** Soft round glow for the carpet pools. */
  readonly glow: Texture;
}

/** What `buildCabinetRows` hands back. */
export interface CabinetRows {
  /** Every instanced mesh, to add to the scene. */
  readonly meshes: readonly InstancedMesh[];
  /** Geometries and materials created here, to free on dispose. */
  readonly owned: readonly (BufferGeometry | Material)[];
  /** World positions and facing of the cabinets, for placing people and sounds next to them. */
  readonly cabinets: readonly { readonly x: number; readonly z: number; readonly turn: number; readonly game: GameKind }[];
}

/**
 * Works out which wall slots the repeated cabinets fill: every slot of both rows except the ones
 * taken by hand-built machines and props.
 * @returns The placements.
 */
function fillerPlacements(): Placement[] {
  const taken = new Set([...Object.values(ROOM_CONFIG.specials), ...RESERVED_SLOTS].map((s) => `${s.side}:${s.slot}`));
  const placements: Placement[] = [];
  let n = 0;
  for (const side of [-1, 1]) {
    for (let slot = 0; slot < ROOM_CONFIG.rows.count; slot++) {
      if (taken.has(`${side}:${slot}`)) continue;
      const [x, z] = rowSlot(side, slot);
      placements.push({
        x,
        z,
        // Left-wall cabinets face +x, right-wall cabinets face -x, so both face the aisle.
        turn: -side * (Math.PI / 2),
        tint: new Color(CABINET_TINTS[n % CABINET_TINTS.length] ?? '#FFFFFF'),
        index: n,
        game: GAME_KINDS[(n * 2 + (side > 0 ? 1 : 0)) % GAME_KINDS.length] ?? 'shooter',
        art: (n * 3 + 1) % 4,
      });
      n += 1;
    }
  }
  return placements;
}

/**
 * Where the repeated cabinets stand and what they play, for placing their sounds.
 * @returns Position, facing and game of each cabinet.
 */
export function fillerCabinets(): readonly { readonly x: number; readonly z: number; readonly turn: number; readonly game: GameKind }[] {
  return fillerPlacements().map((c) => ({ x: c.x, z: c.z, turn: c.turn, game: c.game }));
}

/**
 * Builds all the repeated cabinets down both walls as a few dozen instanced meshes: one draw call
 * per part (body, housing, marquee, bulbs, bezel, screens, glare, panel, buttons, joystick, side
 * art, T-molding, grille, coin door, floor glow) for every cabinet at once. Each cabinet has its
 * own tint, its own game on the screen and one of four painted side-art designs, so the rows read
 * as many different machines. They are scenery: not tappable.
 * @param textures - The textures to use.
 * @returns The meshes, what to dispose and where the cabinets stand.
 */
export function buildCabinetRows(textures: RowTextures): CabinetRows {
  const cabinets = fillerPlacements();
  const meshes: InstancedMesh[] = [];
  const owned: (BufferGeometry | Material)[] = [];
  const cabinetMatrix = new Matrix4();
  const quat = new Quaternion();
  const pos = new Vector3();
  const one = new Vector3(1, 1, 1);
  const white = new Color('#FFFFFF');
  const dark = new Color('#1A1236');

  /**
   * Makes one instanced mesh for a part that appears `per` times on every (selected) cabinet.
   * @param geometry - Shape of the part.
   * @param material - Material (already unique to this part).
   * @param per - Instances of the part per cabinet.
   * @param place - Fills the local matrix and colour for instance `i` of the cabinet.
   * @param filter - Only cabinets this returns true for get the part (default: all).
   * @returns Nothing.
   */
  function part(
    geometry: BufferGeometry,
    material: Material,
    per: number,
    place: (i: number, cabinet: Placement, m: Matrix4, color: Color) => void,
    filter: (cabinet: Placement) => boolean = () => true,
  ): void {
    const chosen = cabinets.filter(filter);
    owned.push(geometry, material);
    if (chosen.length === 0) return;
    const mesh = new InstancedMesh(geometry, material, chosen.length * per);
    const color = new Color();
    const local = new Matrix4();
    chosen.forEach((cabinet, c) => {
      cabinetMatrix.compose(pos.set(cabinet.x, 0, cabinet.z), quat.setFromEuler(new Euler(0, cabinet.turn, 0)), one);
      for (let i = 0; i < per; i++) {
        color.copy(white);
        place(i, cabinet, local, color);
        mesh.setMatrixAt(c * per + i, new Matrix4().multiplyMatrices(cabinetMatrix, local));
        mesh.setColorAt(c * per + i, color);
      }
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.frustumCulled = false;
    mesh.userData.noPick = true;
    meshes.push(mesh);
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
    m.compose(new Vector3(x, y, z), new Quaternion().setFromEuler(new Euler(rx, 0, 0)), one);
  }

  /**
   * A lit material with a plastic or metal finish; each part gets its own so it can be freed with the part.
   * @param roughness - 0 glossy to 1 matte.
   * @param metalness - 0 plastic to 1 metal.
   * @returns The material.
   */
  function std(roughness: number, metalness = 0.05): MeshStandardMaterial {
    return new MeshStandardMaterial({ flatShading: true, roughness, metalness });
  }

  part(new BoxGeometry(1, 1, 0.9), std(0.55), 1, (_i, c, m, col) => {
    at(m, 0, 0.5, 0);
    col.copy(dark).lerp(c.tint, 0.12);
  });
  part(new BoxGeometry(1, 1.1, 0.7), std(0.5), 1, (_i, c, m, col) => {
    at(m, 0, 1.55, -0.1);
    col.copy(dark).lerp(c.tint, 0.08);
  });
  part(new BoxGeometry(1, 0.34, 0.72), std(0.6), 1, (_i, _c, m, col) => {
    at(m, 0, 2.27, -0.1);
    col.set('#0E0A20');
  });
  part(new PlaneGeometry(0.92, 0.27), new MeshBasicMaterial({ map: textures.marqueeArt, toneMapped: false }), 1, (_i, c, m, col) => {
    at(m, 0, 2.27, 0.262);
    col.copy(c.tint);
  });
  part(new PlaneGeometry(0.92, 0.05), new MeshBasicMaterial({ map: textures.bulbs, toneMapped: false }), 1, (_i, _c, m) => {
    at(m, 0, 2.415, 0.266);
  });
  // Bezel: a dark frame that the glass sits in.
  part(new BoxGeometry(0.82, 0.72, 0.05), std(0.7), 1, (_i, _c, m, col) => {
    at(m, 0, 1.56, 0.262, -0.15);
    col.set('#07050C');
  });
  // One screen mesh per game, each with its own live texture.
  for (const game of GAME_KINDS) {
    part(
      new PlaneGeometry(0.66, 0.58),
      new MeshBasicMaterial({ map: textures.games[game], toneMapped: false }),
      1,
      (_i, _c, m) => at(m, 0, 1.56, 0.29, -0.15),
      (c) => c.game === game,
    );
  }
  part(new PlaneGeometry(0.66, 0.58), new MeshBasicMaterial({ map: textures.glare, transparent: true, depthWrite: false, blending: AdditiveBlending, opacity: 0.8 }), 1, (_i, _c, m) => {
    at(m, 0, 1.56, 0.294, -0.15);
  });
  part(new BoxGeometry(1, 0.08, 0.42), std(0.4, 0.2), 1, (_i, _c, m, col) => {
    at(m, 0, 1.07, 0.52, 0.3);
    col.set('#07050F');
  });
  part(new BoxGeometry(0.09, 0.05, 0.09), new MeshBasicMaterial({}), 3, (i, c, m, col) => {
    m.compose(new Vector3(0.05 + i * 0.16, 1.13, 0.55), new Quaternion().setFromEuler(new Euler(0.3, 0, 0)), one);
    col.set(CABINET_TINTS[(c.index + i * 3 + 1) % CABINET_TINTS.length] ?? '#FFFFFF');
  });
  part(new CylinderGeometry(0.012, 0.012, 0.13, 6), std(0.3, 0.8), 1, (_i, _c, m, col) => {
    m.compose(new Vector3(-0.22, 1.16, 0.53), new Quaternion().setFromEuler(new Euler(0.3, 0, 0)), one);
    col.set('#CFCFE6');
  });
  part(new SphereGeometry(0.05, 8, 6), std(0.25, 0.1), 1, (_i, c, m, col) => {
    m.compose(new Vector3(-0.22, 1.23, 0.55), new Quaternion(), one);
    col.copy(c.tint);
  });
  // Painted side art: four designs, one mesh each.
  for (let v = 0; v < textures.sideArt.length; v++) {
    part(
      new BoxGeometry(0.03, 1.95, 0.66),
      new MeshBasicMaterial({ map: textures.sideArt[v] ?? null, toneMapped: false, color: '#C8C8D8' }),
      2,
      (i, _c, m) => at(m, i === 0 ? -0.515 : 0.515, 1.05, -0.02),
      (c) => c.art === v,
    );
  }
  // T-molding: bright plastic edge trim up the front corners of body and housing.
  part(new BoxGeometry(0.035, 1, 0.035), new MeshBasicMaterial({ toneMapped: false }), 4, (i, c, m, col) => {
    m.compose(new Vector3(i % 2 === 0 ? -0.5 : 0.5, i < 2 ? 0.5 : 1.55, i < 2 ? 0.45 : 0.25), new Quaternion(), new Vector3(1, i < 2 ? 1 : 1.1, 1));
    col.copy(c.tint);
  });
  part(new BoxGeometry(0.5, 0.13, 0.02), std(0.9), 1, (_i, _c, m, col) => {
    at(m, 0, 0.84, 0.455);
    col.set('#030208');
  });
  part(new BoxGeometry(0.3, 0.3, 0.02), std(0.3, 0.85), 1, (_i, _c, m, col) => {
    at(m, 0, 0.5, 0.455);
    col.set('#C9A13A');
  });
  part(new BoxGeometry(0.03, 0.09, 0.02), new MeshBasicMaterial({ toneMapped: false }), 2, (i, _c, m, col) => {
    at(m, i === 0 ? -0.06 : 0.06, 0.55, 0.468);
    col.set('#FF5030');
  });
  // Light spilling from the screen onto the carpet.
  part(new PlaneGeometry(2.0, 2.0), new MeshBasicMaterial({ map: textures.glow, transparent: true, depthWrite: false, opacity: 0.55, blending: AdditiveBlending, fog: false }), 1, (_i, c, m, col) => {
    m.compose(new Vector3(0, 0.02, 1.15), new Quaternion().setFromEuler(new Euler(-Math.PI / 2, 0, 0)), one);
    col.copy(c.tint);
  });
  return { meshes, owned, cabinets: cabinets.map((c) => ({ x: c.x, z: c.z, turn: c.turn, game: c.game })) };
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
