import { CanvasTexture, Group, NearestFilter, SRGBColorSpace, TorusGeometry } from 'three';
import type { BufferGeometry, Mesh, Texture } from 'three';
import { posterTexture, stainTexture, POSTER_VARIANTS } from './art';
import { ROOM_CONFIG } from './config';
import { rowSlot } from './layout';
import { addGlow } from './machines';
import type { MachineAssets } from './machines';
import { mergeStatic } from './merge';
import { makeDrawing } from './textures';

const C = ROOM_CONFIG.colors;

/** The scenery that is not a repeated cabinet, with its animation. */
export interface Props {
  /** Everything to add to the scene. */
  readonly group: Group;
  /** Moves the animated parts (pinball lights, hockey puck, claw is elsewhere) for the given time. */
  readonly update: (seconds: number) => void;
  /** Draws the flashing pinball textures; call at a low rate. */
  readonly paint: (seconds: number) => void;
  /** Merged geometries to dispose. */
  readonly merged: readonly BufferGeometry[];
}

/**
 * Adds a mesh to a group at a position.
 * @param parent - Group.
 * @param mesh - Mesh.
 * @param x - X.
 * @param y - Y.
 * @param z - Z.
 * @returns The mesh.
 */
function put(parent: Group, mesh: Mesh, x: number, y: number, z: number): Mesh {
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}

/**
 * Makes a small pixel-art texture that nearest-neighbour filtering keeps crisp.
 * @param canvas - The drawn canvas.
 * @returns The texture.
 */
function crisp(canvas: HTMLCanvasElement): CanvasTexture {
  const t = new CanvasTexture(canvas);
  t.colorSpace = SRGBColorSpace;
  t.magFilter = NearestFilter;
  t.minFilter = NearestFilter;
  t.generateMipmaps = false;
  return t;
}

/**
 * Builds the props: a pinball machine with a flashing playfield, an air hockey table with a sliding
 * puck, a sit-down racer, a vending machine, a trash can, a soda cup, a stool, cables, a stain on the
 * carpet and posters on the walls. Nothing here is tappable.
 * @param assets - Shared assets (kit, glow texture).
 * @param racerScreen - The live racer game texture, shown on the sit-down cabinet.
 * @returns The props.
 */
export function buildProps(assets: MachineAssets, racerScreen: Texture): Props {
  const { kit } = assets;
  const group = new Group();
  const metal = kit.standard('#8A8AA0', 0.3, 0.9);
  const dark = kit.lambert('#07050F');
  const { props } = ROOM_CONFIG;

  // ----- pinball: flashing playfield and backglass
  const pinDraw = makeDrawing(64, 96);
  const pinTexture = kit.own(crisp(pinDraw.canvas));
  const glassDraw = makeDrawing(64, 48);
  const glassTexture = kit.own(crisp(glassDraw.canvas));
  const pin = new Group();
  const [px, pz] = rowSlot(props.pinball.side, props.pinball.slot);
  pin.position.set(px - props.pinball.side * 0.25, 0, pz);
  pin.rotation.y = -props.pinball.side * (Math.PI / 2);
  group.add(pin);
  put(pin, kit.box(0.7, 0.8, 1.35, kit.lambert('#1E1A46')), 0, 0.4, -0.05);
  put(pin, kit.box(0.72, 0.05, 1.37, kit.lambert(C.cherry, C.cherry, 0.3)), 0, 0.81, -0.05);
  const field = put(pin, kit.plane(0.62, 1.15, kit.textured(pinTexture, { fog: true })), 0, 0.86, -0.05);
  field.rotation.x = -Math.PI / 2 + 0.2;
  put(pin, kit.box(0.72, 1.0, 0.22, kit.lambert('#160F36')), 0, 1.35, -0.6);
  put(pin, kit.plane(0.62, 0.62, kit.textured(glassTexture, { fog: true })), 0, 1.35, -0.486);
  put(pin, kit.box(0.04, 0.1, 0.16, kit.lambert(C.gold, C.gold, 0.5)), 0.38, 0.9, 0.45);
  put(pin, kit.box(0.04, 0.1, 0.16, kit.lambert(C.gold, C.gold, 0.5)), -0.38, 0.9, 0.45);
  for (const x of [-0.3, 0.3]) for (const z of [0.5, -0.6]) put(pin, kit.box(0.05, 0.1, 0.05, metal), x, 0.05, z);

  // ----- air hockey: table, rails, a puck sliding to and fro, two mallets
  const table = new Group();
  const [hx, hz1] = rowSlot(props.airHockey.side, props.airHockey.slot);
  const hz2 = rowSlot(props.airHockey.side, props.airHockey.slot + 1)[1];
  table.position.set(hx + 0.2, 0, (hz1 + hz2) / 2);
  group.add(table);
  const hockeyDraw = makeDrawing(48, 96);
  const hc = hockeyDraw.ctx;
  hc.fillStyle = '#0A2A6A';
  hc.fillRect(0, 0, 48, 96);
  hc.strokeStyle = '#FFFFFF';
  hc.lineWidth = 2;
  hc.strokeRect(2, 2, 44, 92);
  hc.beginPath();
  hc.moveTo(2, 48);
  hc.lineTo(46, 48);
  hc.stroke();
  hc.beginPath();
  hc.arc(24, 48, 9, 0, Math.PI * 2);
  hc.stroke();
  hc.fillStyle = C.cherryGlow;
  hc.fillRect(14, 0, 20, 3);
  hc.fillRect(14, 93, 20, 3);
  const hockeyTexture = kit.own(crisp(hockeyDraw.canvas));
  const top = put(table, kit.plane(1.0, 2.1, kit.textured(hockeyTexture)), 0, 0.82, 0);
  top.rotation.x = -Math.PI / 2;
  put(table, kit.box(1.14, 0.08, 2.24, kit.lambert('#121028')), 0, 0.78, 0);
  for (const x of [-0.56, 0.56]) put(table, kit.box(0.06, 0.09, 2.24, kit.lambert('#C9C9E0')), x, 0.87, 0);
  for (const z of [-1.1, 1.1]) put(table, kit.box(1.14, 0.09, 0.06, kit.lambert('#C9C9E0')), 0, 0.87, z);
  for (const z of [-0.95, 0.95]) put(table, kit.box(1.0, 0.76, 0.1, kit.lambert('#141030')), 0, 0.38, z);
  const puck = put(table, kit.cylinder(0.05, 0.05, 0.02, kit.lambert(C.gold, C.gold, 0.6), 10), 0, 0.84, 0);
  const malletA = put(table, kit.cylinder(0.07, 0.07, 0.06, kit.lambert(C.cherryGlow, C.cherryGlow, 0.5), 10), 0, 0.86, 0.7);
  const malletB = put(table, kit.cylinder(0.07, 0.07, 0.06, kit.lambert(C.mint, C.mint, 0.5), 10), 0, 0.86, -0.7);
  for (const moving of [puck, malletA, malletB]) moving.userData.animated = true;
  const glowTable = addGlow(table, assets, C.cobalt, 1.8, 2.8, 0.45);
  glowTable.rotation.x = -Math.PI / 2;
  glowTable.position.set(0, 0.02, 0);

  // ----- sit-down racer: a cabinet with a screen, a wheel, a seat and pedals
  const racer = new Group();
  const [rx, rz] = rowSlot(props.racer.side, props.racer.slot);
  racer.position.set(rx, 0, rz);
  racer.rotation.y = -props.racer.side * (Math.PI / 2);
  group.add(racer);
  put(racer, kit.box(0.9, 1.1, 0.8, kit.lambert('#7A1030')), 0, 0.55, 0);
  put(racer, kit.box(0.92, 0.04, 0.82, kit.lambert(C.gold, C.gold, 0.4)), 0, 1.12, 0);
  put(racer, kit.box(0.86, 0.7, 0.6, kit.lambert('#7A1030')), 0, 1.5, -0.1);
  put(racer, kit.box(0.74, 0.6, 0.05, kit.lambert('#05030C')), 0, 1.5, 0.22);
  put(racer, kit.plane(0.66, 0.54, kit.textured(racerScreen, { fog: false })), 0, 1.5, 0.249);
  const wheelMount = put(racer, kit.box(0.1, 0.1, 0.3, metal), 0, 1.0, 0.5);
  wheelMount.rotation.x = 0.4;
  const wheel = put(racer, kit.shaped('wheel', () => new TorusGeometry(0.15, 0.025, 6, 14), kit.lambert('#101018')), 0, 1.08, 0.64);
  wheel.rotation.x = -0.5;
  wheel.userData.animated = true;
  put(racer, kit.box(0.5, 0.18, 0.5, kit.lambert('#161030')), 0, 0.09, 0.85);
  put(racer, kit.box(0.42, 0.14, 0.44, kit.lambert('#101018')), 0, 0.4, 1.35);
  put(racer, kit.box(0.42, 0.5, 0.1, kit.lambert('#101018')), 0, 0.68, 1.55);
  put(racer, kit.box(0.5, 0.5, 0.8, kit.lambert('#161030')), 0, 0.25, 1.35);

  // ----- vending machine: a lit glass front of little products
  const vend = new Group();
  const [vx, vz] = rowSlot(props.vending.side, props.vending.slot);
  vend.position.set(vx, 0, vz);
  vend.rotation.y = -props.vending.side * (Math.PI / 2);
  group.add(vend);
  const vDraw = makeDrawing(48, 72);
  const vc = vDraw.ctx;
  vc.fillStyle = '#0A0818';
  vc.fillRect(0, 0, 48, 72);
  const snack = ['#FF2A6D', '#FFC700', '#05FFA1', '#3B49DF', '#FF7A1A', '#8A3BFF'];
  for (let row = 0; row < 5; row++) for (let col = 0; col < 4; col++) {
    vc.fillStyle = snack[(row * 2 + col) % snack.length] ?? '#FFFFFF';
    vc.fillRect(4 + col * 11, 5 + row * 13, 8, 10);
  }
  const vTexture = kit.own(crisp(vDraw.canvas));
  put(vend, kit.box(0.95, 1.85, 0.75, kit.lambert('#B01845')), 0, 0.925, 0);
  put(vend, kit.plane(0.62, 1.15, kit.textured(vTexture, { fog: false })), -0.1, 1.15, 0.376);
  put(vend, kit.box(0.2, 0.7, 0.03, kit.lambert('#1A1436')), 0.3, 1.3, 0.38);
  put(vend, kit.box(0.5, 0.18, 0.03, dark), 0, 0.3, 0.38);
  put(vend, kit.box(0.95, 0.1, 0.78, kit.basic(C.gold)), 0, 1.88, 0);

  // ----- little imperfections: trash can, soda cup, stool, cables, a stain, a water-cooler
  const [bx, bz] = rowSlot(-1, 7);
  const can = put(group, kit.cylinder(0.2, 0.17, 0.5, kit.standard('#3A3A48', 0.5, 0.5), 10), bx + 1.4, 0.25, bz + 0.2);
  can.rotation.z = 0.04;
  put(group, kit.cylinder(0.21, 0.21, 0.03, dark, 10), bx + 1.4, 0.51, bz + 0.2);
  const [cx, cz] = rowSlot(-1, 5);
  put(group, kit.cylinder(0.045, 0.035, 0.12, kit.lambert('#FFFFFF', '#FF2A6D', 0.3), 8), cx + 0.05, 2.5, cz + 0.05);
  put(group, kit.cylinder(0.005, 0.005, 0.12, kit.lambert('#FF2A6D'), 4), cx + 0.05, 2.6, cz + 0.05);
  const [sx, sz] = rowSlot(1, 1);
  put(group, kit.cylinder(0.17, 0.17, 0.05, kit.lambert('#CC004B', '#CC004B', 0.2), 10), sx - 1.25, 0.66, sz);
  put(group, kit.cylinder(0.03, 0.03, 0.64, metal, 6), sx - 1.25, 0.33, sz);
  put(group, kit.cylinder(0.16, 0.18, 0.03, metal, 10), sx - 1.25, 0.015, sz);
  const cable = kit.lambert('#050408');
  const segments: readonly [number, number, number, number][] = [[-1.5, 2.4, 0.9, 0.4], [-1.05, 2.35, 0.3, -0.5], [-0.8, 1.9, 0.7, 0.2], [-0.55, 1.5, 0.5, 0.6]];
  for (const [x, z, len, rot] of segments) {
    const seg = put(group, kit.box(0.035, 0.025, len, cable), x, 0.015, z);
    seg.rotation.y = rot;
  }
  const stain = put(group, kit.plane(1.3, 1.3, kit.textured(kit.own(stainTexture()), { opacity: 0.8 })), 0.55, 0.016, -0.2);
  stain.rotation.x = -Math.PI / 2;

  // ----- posters above the cabinets
  const { shell } = ROOM_CONFIG;
  let n = 0;
  for (const side of [-1, 1]) {
    for (const z of [2.2, 0.2, -1.8, -3.6]) {
      const poster = put(group, kit.plane(0.62, 0.82, kit.textured(kit.own(posterTexture(n % POSTER_VARIANTS)), { fog: true })), side * (shell.halfWidth - 0.02), 3.15, z);
      poster.rotation.y = -side * (Math.PI / 2);
      n += 1;
    }
  }

  const merged = [pin, table, racer, vend].flatMap((part) => mergeStatic(part));
  let lastPaint = -Infinity;
  return {
    group,
    merged,
    update: (t) => {
      // The puck slides along the table, bouncing between the rails; the mallets chase it.
      const along = Math.sin(t * 1.3) * 0.85;
      const across = Math.sin(t * 2.7) * 0.38;
      puck.position.set(across, 0.84, along);
      malletA.position.set(across * 0.8, 0.86, Math.max(0.35, along * 0.6 + 0.7));
      malletB.position.set(across * 0.8, 0.86, Math.min(-0.35, along * 0.6 - 0.7));
      wheel.rotation.z = Math.sin(t * 1.1) * 0.6;
    },
    paint: (t) => {
      if (t - lastPaint < 0.12) return;
      lastPaint = t;
      const g = pinDraw.ctx;
      g.fillStyle = '#12082A';
      g.fillRect(0, 0, 64, 96);
      g.fillStyle = '#2A1060';
      g.beginPath();
      g.arc(32, 30, 26, Math.PI, 0);
      g.fill();
      const bumpers: readonly [number, number][] = [[20, 24], [44, 24], [32, 40], [16, 52], [48, 52]];
      bumpers.forEach(([x, y], i) => {
        const on = Math.floor(t * 6 + i * 1.7) % 3 === 0;
        g.fillStyle = on ? '#FFFFFF' : ['#FF2A6D', '#05FFA1', '#FFC700', '#3B49DF', '#8A3BFF'][i] ?? '#FFFFFF';
        g.beginPath();
        g.arc(x, y, on ? 6 : 5, 0, Math.PI * 2);
        g.fill();
      });
      for (let i = 0; i < 6; i++) {
        g.fillStyle = Math.floor(t * 8) % 6 === i ? '#FFFFFF' : '#FFC700';
        g.fillRect(8 + i * 9, 66, 5, 3);
      }
      g.fillStyle = '#C9C9E0';
      g.fillRect(16, 82, 12, 3);
      g.fillRect(36, 82, 12, 3);
      g.fillStyle = '#FFFFFF';
      g.fillRect(28 + Math.sin(t * 2.3) * 20, 40 + ((t * 30) % 40), 3, 3);
      pinTexture.needsUpdate = true;
      const b = glassDraw.ctx;
      const grad = b.createLinearGradient(0, 0, 0, 48);
      grad.addColorStop(0, '#FF2A6D');
      grad.addColorStop(1, '#FFC700');
      b.fillStyle = grad;
      b.fillRect(0, 0, 64, 48);
      b.fillStyle = '#12082A';
      b.fillRect(0, 30, 64, 18);
      b.fillStyle = Math.floor(t * 4) % 2 ? '#FFFFFF' : '#05FFA1';
      b.fillRect(8, 36, 48, 6);
      glassTexture.needsUpdate = true;
    },
  };
}
