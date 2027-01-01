import { Group } from 'three';
import type { Material, Mesh, Object3D, Texture } from 'three';
import { ROOM_CONFIG } from './config';
import type { Kit } from './kit';
import type { MachineId } from './types';

const C = ROOM_CONFIG.colors;

/** What the builders need to place glow quads: the shared glow texture and the halo around the hero screen. */
export interface MachineAssets {
  readonly kit: Kit;
  readonly glow: Texture;
  readonly halo: Texture;
  /** Painted side art of the hero cabinet. */
  readonly heroSide: Texture;
  /** CRT glare highlight. */
  readonly glare: Texture;
}

/**
 * Marks an object, and everything under it, as belonging to a machine so a tap ray can name it.
 * Objects flagged `noPick` (glow quads) are left out, so light never steals a tap.
 * @param root - The machine group.
 * @param id - The machine it is.
 * @returns Nothing.
 */
export function tagMachine(root: Object3D, id: MachineId): void {
  root.traverse((node) => {
    if (!node.userData.noPick) node.userData.machine = id;
  });
}

/**
 * Adds a mesh to a parent at a position.
 * @param parent - Group to add to.
 * @param mesh - The mesh.
 * @param x - Local x.
 * @param y - Local y.
 * @param z - Local z.
 * @returns The same mesh.
 */
export function put(parent: Object3D, mesh: Mesh, x: number, y: number, z: number): Mesh {
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}

/**
 * Adds an additive glow quad that cannot be tapped.
 * @param parent - Group to add to.
 * @param assets - Shared assets.
 * @param color - Light colour.
 * @param w - Width.
 * @param h - Height.
 * @param opacity - Strength.
 * @returns The quad, so the caller can rotate or move it.
 */
export function addGlow(parent: Object3D, assets: MachineAssets, color: string, w: number, h: number, opacity: number): Mesh {
  const quad = assets.kit.plane(w, h, assets.kit.textured(assets.glow, { additive: true, opacity, color, fog: false }));
  quad.userData.noPick = true;
  quad.renderOrder = 5;
  parent.add(quad);
  return quad;
}

/**
 * Adds a joystick (base, shaft and ball) to a control panel.
 * @param panel - The control panel group.
 * @param kit - Kit of tools.
 * @param x - Local x on the panel.
 * @param z - Local z on the panel.
 * @param ball - Colour of the ball.
 * @returns Nothing.
 */
export function addJoystick(panel: Object3D, kit: Kit, x: number, z: number, ball: string): void {
  put(panel, kit.cylinder(0.075, 0.085, 0.02, kit.lambert('#0A0716')), x, 0.06, z);
  put(panel, kit.cylinder(0.014, 0.014, 0.17, kit.lambert('#CFCFE6')), x, 0.15, z);
  put(panel, kit.sphere(0.055, kit.lambert(ball, ball, 0.35)), x, 0.26, z);
}

/**
 * Adds a round arcade button to a control panel.
 * @param panel - The control panel group.
 * @param kit - Kit of tools.
 * @param x - Local x.
 * @param z - Local z.
 * @param color - Button colour; it glows on its own.
 * @returns Nothing.
 */
export function addButton(panel: Object3D, kit: Kit, x: number, z: number, color: string): void {
  put(panel, kit.cylinder(0.05, 0.058, 0.04, kit.lambert(color, color, 0.8)), x, 0.075, z);
}

/**
 * The hero cabinet: a tall deep-indigo body with cherry and gold trim, a lit marquee, a CRT
 * that tilts slightly upwards, a joystick, two buttons and a coin slot.
 * @param assets - Shared assets.
 * @param marquee - Material carrying the marquee text texture.
 * @param screen - Material carrying the live CRT texture.
 * @returns The group, tagged as the hero machine.
 */
export function buildHeroCabinet(assets: MachineAssets, marquee: Material, screen: Material): Group {
  const { kit } = assets;
  const g = new Group();
  const body = kit.lambert('#2A2066');
  const dark = kit.lambert('#07050F');
  const cherry = kit.lambert(C.cherry, C.cherry, 0.45);
  const gold = kit.lambert(C.gold, C.gold, 0.5);

  put(g, kit.box(1.36, 0.08, 1.06, dark), 0, 0.04, 0);
  put(g, kit.box(1.3, 0.92, 1.0, body), 0, 0.54, 0);
  put(g, kit.box(1.32, 0.05, 1.02, cherry), 0, 1.0, 0);
  put(g, kit.box(1.32, 0.04, 1.02, gold), 0, 0.13, 0);
  // Side art: a painted design down each flank, a gold pinstripe and bright T-molding on the front edges.
  const sideMat = kit.textured(assets.heroSide, { fog: true });
  for (const side of [-1, 1]) {
    put(g, kit.box(0.02, 2.0, 0.82, sideMat), side * 0.66, 1.2, -0.05);
    put(g, kit.box(0.028, 2.0, 0.03, gold), side * 0.66, 1.2, 0.37);
    put(g, kit.box(0.04, 1.0, 0.04, kit.basic(C.cherryGlow)), side * 0.655, 0.54, 0.5);
  }

  // Control panel: slopes down towards the player.
  const panel = new Group();
  panel.position.set(0, 1.08, 0.6);
  panel.rotation.x = 0.3;
  g.add(panel);
  put(panel, kit.box(1.3, 0.1, 0.5, kit.lambert('#3A2A7E')), 0, 0, 0);
  put(panel, kit.box(1.3, 0.04, 0.03, gold), 0, 0.03, 0.245);
  addJoystick(panel, kit, -0.3, 0.02, C.cherryGlow);
  addButton(panel, kit, 0.08, 0.08, C.mint);
  addButton(panel, kit, 0.24, 0.08, C.gold);
  addButton(panel, kit, 0.4, 0.08, C.cherryGlow);
  addButton(panel, kit, 0.16, -0.06, C.cobalt);
  addButton(panel, kit, 0.32, -0.06, C.orange);

  // Coin door: a gold plate with a glowing slot.
  put(g, kit.box(0.34, 0.42, 0.03, gold), 0, 0.56, 0.515);
  put(g, kit.box(0.2, 0.3, 0.02, kit.lambert('#120B2E')), 0, 0.56, 0.535);
  put(g, kit.box(0.035, 0.14, 0.02, kit.basic(C.cherryGlow)), 0, 0.62, 0.55);
  put(g, kit.box(0.1, 0.07, 0.02, dark), 0, 0.46, 0.55);
  put(g, kit.box(0.045, 0.045, 0.02, kit.basic(C.gold)), -0.07, 0.7, 0.55);
  put(g, kit.box(0.045, 0.045, 0.02, kit.basic(C.gold)), 0.07, 0.7, 0.55);

  // Screen housing, bezel and the CRT itself.
  put(g, kit.box(1.3, 1.02, 0.8, body), 0, 1.53, -0.14);
  // The screen in the hero's own space. (layout.ts gives the same rectangle in world space for the camera.)
  const target = ROOM_CONFIG.heroScreen;
  const [cx, cy, cz] = target.center;
  const [nx, ny, nz] = [0, Math.sin(target.tiltUp), Math.cos(target.tiltUp)];
  const tilt = -target.tiltUp;
  const bezel = put(g, kit.box(target.width + 0.2, target.height + 0.18, 0.06, dark), cx - nx * 0.032, cy - ny * 0.032, cz - nz * 0.032);
  bezel.rotation.x = tilt;
  const crt = put(g, kit.plane(target.width, target.height, screen), cx, cy, cz);
  crt.rotation.x = tilt;
  const glare = kit.plane(target.width, target.height, kit.textured(assets.glare, { additive: true, opacity: 0.9, fog: false }));
  glare.userData.noPick = true;
  glare.position.set(cx + nx * 0.004, cy + ny * 0.004, cz + nz * 0.004);
  glare.rotation.x = tilt;
  g.add(glare);

  // Marquee: a lit panel under a gold and cherry cap.
  put(g, kit.box(1.3, 0.46, 0.8, body), 0, 2.27, -0.14);
  put(g, kit.plane(1.24, 0.4, marquee), 0, 2.27, 0.262);
  put(g, kit.box(1.36, 0.06, 0.86, gold), 0, 2.53, -0.14);
  put(g, kit.box(1.32, 0.05, 0.82, cherry), 0, 2.58, -0.14);
  put(g, kit.box(1.32, 0.04, 0.02, gold), 0, 2.04, 0.26);

  tagMachine(g, 'hero');
  return g;
}

/**
 * A two-joystick cabinet: a cobalt body with cherry and gold trim, a duel screen, two sticks and
 * a marquee that names the destination.
 * @param assets - Shared assets.
 * @param screen - Material carrying the live CRT texture.
 * @param marquee - Material carrying the marquee text texture.
 * @returns The group, tagged as the two-stick machine.
 */
export function buildTwoStickCabinet(assets: MachineAssets, screen: Material, marquee: Material): Group {
  const { kit } = assets;
  const g = new Group();
  const body = kit.lambert('#1E2A8A');
  const lit = kit.lambert(C.cobalt, C.cobalt, 0.5);
  const cherry = kit.lambert(C.cherry, C.cherry, 0.4);
  put(g, kit.box(1.34, 0.08, 0.96, kit.lambert('#07050F')), 0, 0.04, 0);
  put(g, kit.box(1.3, 0.92, 0.9, body), 0, 0.54, 0);
  put(g, kit.box(1.32, 0.04, 0.92, lit), 0, 1.0, 0);
  // Two painted stripes down the front, one per player.
  put(g, kit.box(0.05, 0.9, 0.02, kit.basic(C.cherryGlow)), -0.5, 0.54, 0.46);
  put(g, kit.box(0.05, 0.9, 0.02, kit.basic(C.gold)), 0.5, 0.54, 0.46);
  const panel = new Group();
  panel.position.set(0, 1.07, 0.52);
  panel.rotation.x = 0.28;
  g.add(panel);
  put(panel, kit.box(1.3, 0.1, 0.46, kit.lambert('#1C1A46')), 0, 0, 0);
  addJoystick(panel, kit, -0.38, 0.02, C.cherryGlow);
  addJoystick(panel, kit, 0.38, 0.02, C.gold);
  addButton(panel, kit, -0.16, 0.06, C.mint);
  addButton(panel, kit, 0.16, 0.06, C.mint);
  put(g, kit.box(1.3, 0.9, 0.7, body), 0, 1.5, -0.1);
  put(g, kit.box(0.82, 0.74, 0.06, kit.lambert('#05030C')), 0, 1.5, 0.27);
  const s = ROOM_CONFIG.screens.twoStick;
  put(g, kit.plane(s.width, s.height, screen), s.center[0], s.center[1], s.center[2]);
  put(g, kit.box(1.3, 0.34, 0.7, body), 0, 2.13, -0.1);
  put(g, kit.plane(1.22, 0.27, marquee), 0, 2.13, 0.252);
  put(g, kit.box(1.34, 0.05, 0.74, cherry), 0, 2.33, -0.1);
  tagMachine(g, 'twoStick');
  return g;
}

/**
 * The high-score machine: a tall dark cabinet with a big board of glowing digits.
 * @param assets - Shared assets.
 * @param board - Material carrying the live screen texture.
 * @param marquee - Material carrying the marquee text texture.
 * @returns The group.
 */
export function buildHiScoreMachine(assets: MachineAssets, board: Material, marquee: Material): Group {
  const { kit } = assets;
  const g = new Group();
  const body = kit.lambert('#1A1446');
  const gold = kit.lambert(C.gold, C.gold, 0.5);
  put(g, kit.box(1.16, 0.08, 0.76, kit.lambert('#07050F')), 0, 0.04, 0);
  put(g, kit.box(1.1, 2.5, 0.7, body), 0, 1.33, 0);
  put(g, kit.box(1.02, 1.02, 0.04, kit.lambert('#05030C')), 0, 1.55, 0.355);
  const spec = ROOM_CONFIG.screens.hiScore;
  put(g, kit.plane(spec.width, spec.height, board), spec.center[0], spec.center[1], spec.center[2]);
  put(g, kit.box(1.14, 0.05, 0.72, gold), 0, 2.62, 0);
  put(g, kit.plane(1.02, 0.3, marquee), 0, 2.37, 0.356);
  put(g, kit.box(1.14, 0.04, 0.72, gold), 0, 0.92, 0);
  put(g, kit.box(0.36, 0.3, 0.03, gold), 0, 0.6, 0.36);
  put(g, kit.box(0.03, 0.12, 0.02, kit.basic(C.cherryGlow)), 0, 0.64, 0.38);
  tagMachine(g, 'hiScore');
  return g;
}

/**
 * A claw machine: a cherry base, a glass box with gold posts, a heap of round prizes and a claw.
 * @param assets - Shared assets.
 * @returns The group.
 */
export function buildClawMachine(assets: MachineAssets): Group {
  const { kit } = assets;
  const g = new Group();
  const cherry = kit.lambert(C.cherry, C.cherry, 0.3);
  const gold = kit.lambert(C.gold, C.gold, 0.5);
  put(g, kit.box(1.36, 0.08, 1.06, kit.lambert('#07050F')), 0, 0.04, 0);
  put(g, kit.box(1.3, 0.8, 1.0, cherry), 0, 0.48, 0);
  put(g, kit.box(1.32, 0.05, 1.02, gold), 0, 0.9, 0);
  const glass = put(g, kit.box(1.24, 1.32, 0.94, kit.basic('#7FB6FF', 0.1)), 0, 1.58, 0);
  glass.renderOrder = 3;
  for (const x of [-0.62, 0.62]) for (const z of [-0.47, 0.47]) put(g, kit.box(0.05, 1.36, 0.05, gold), x, 1.58, z);
  put(g, kit.box(1.36, 0.24, 1.06, gold), 0, 2.36, 0);
  put(g, kit.box(1.2, 0.14, 0.02, kit.basic('#FFF3B0')), 0, 2.36, 0.54);
  const prizes: readonly [number, number, number, string][] = [
    [-0.4, 1.05, 0.1, C.mint], [-0.1, 1.05, -0.15, C.cherryGlow], [0.25, 1.05, 0.2, C.gold],
    [0.45, 1.05, -0.1, C.cobalt], [-0.3, 1.05, -0.3, C.gold], [0.05, 1.25, 0, C.mint], [-0.25, 1.22, 0.05, C.cherryGlow],
  ];
  for (const [x, y, z, color] of prizes) put(g, kit.sphere(0.16, kit.lambert(color, color, 0.35)), x, y, z);
  // The claw hangs from a rig that travels across the top, lowers, grabs and comes back.
  const rig = new Group();
  rig.position.set(0, 2.2, 0);
  rig.userData.animated = true;
  g.add(rig);
  put(rig, kit.cylinder(0.012, 0.012, 0.6, kit.lambert('#CFCFE6')), 0, -0.3, 0);
  put(rig, kit.box(0.1, 0.06, 0.1, kit.lambert('#9A9AB8')), 0, -0.62, 0);
  const prongs: Mesh[] = [];
  for (const a of [0, 1, 2]) {
    const prong = put(rig, kit.box(0.025, 0.14, 0.025, kit.lambert('#CFCFE6')), Math.cos(a * 2.09) * 0.06, -0.72, Math.sin(a * 2.09) * 0.06);
    prong.rotation.z = Math.cos(a * 2.09) * 0.3;
    prong.rotation.x = Math.sin(a * 2.09) * 0.3;
    prongs.push(prong);
  }
  g.userData.update = (t: number): void => {
    // A six-second cycle: drift to a prize, lower, close, rise, carry it over and open.
    const c = (t % 7) / 7;
    const drift = Math.sin(c * Math.PI * 2) * 0.3;
    const lower = c > 0.25 && c < 0.55 ? Math.sin(((c - 0.25) / 0.3) * Math.PI) * 0.55 : 0;
    const grip = c > 0.4 && c < 0.8 ? 0.35 : 0;
    rig.position.set(drift, 2.2 - lower, Math.cos(c * Math.PI * 2) * 0.2);
    prongs.forEach((p, i) => {
      p.rotation.z = Math.cos(i * 2.09) * (0.3 - grip);
      p.rotation.x = Math.sin(i * 2.09) * (0.3 - grip);
    });
  };
  return g;
}
