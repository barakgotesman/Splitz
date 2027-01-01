import { CatmullRomCurve3, Group, TorusGeometry, TubeGeometry, Vector3 } from 'three';
import type { Material } from 'three';
import { ROOM_CONFIG } from './config';
import { addButton, put, tagMachine } from './machines';
import type { MachineAssets } from './machines';

const C = ROOM_CONFIG.colors;

/**
 * The online cabinet: a teal body with a globe on top and a fat network cable that plugs into the
 * front and climbs up into the ceiling, so it is plainly "the internet machine".
 * @param assets - Shared assets.
 * @param screen - Material carrying the live CRT texture.
 * @param marquee - Material carrying the marquee text texture.
 * @returns The group, tagged as the online machine.
 */
export function buildOnlineCabinet(assets: MachineAssets, screen: Material, marquee: Material): Group {
  const { kit } = assets;
  const g = new Group();
  const body = kit.lambert('#0B3A44');
  const teal = kit.lambert(C.teal, C.teal, 0.55);
  const dark = kit.lambert('#03141A');
  put(g, kit.box(1.34, 0.08, 1.0, kit.lambert('#07050F')), 0, 0.04, 0);
  put(g, kit.box(1.3, 0.92, 0.94, body), 0, 0.54, 0);
  put(g, kit.box(1.32, 0.04, 0.96, teal), 0, 1.0, 0);
  // A row of link lights across the base, like the front of a router.
  for (let i = 0; i < 6; i++) put(g, kit.box(0.06, 0.04, 0.02, kit.basic(i % 3 === 0 ? C.gold : C.mint)), -0.35 + i * 0.14, 0.2, 0.475);
  // Control panel: two big buttons and a trackball.
  const panel = new Group();
  panel.position.set(0, 1.07, 0.54);
  panel.rotation.x = 0.28;
  g.add(panel);
  put(panel, kit.box(1.3, 0.1, 0.46, kit.lambert('#0E2A33')), 0, 0, 0);
  put(panel, kit.sphere(0.09, kit.lambert('#7FB6FF', '#7FB6FF', 0.4)), -0.1, 0.09, 0.02);
  addButton(panel, kit, 0.3, 0.05, C.teal);
  addButton(panel, kit, 0.46, 0.05, C.gold);
  // Cabinet head with the screen.
  put(g, kit.box(1.3, 0.96, 0.74, body), 0, 1.5, -0.1);
  put(g, kit.box(0.92, 0.82, 0.06, dark), 0, 1.5, 0.3);
  const s = ROOM_CONFIG.screens.online;
  put(g, kit.plane(s.width, s.height, screen), s.center[0], s.center[1], s.center[2]);
  put(g, kit.box(1.3, 0.34, 0.74, body), 0, 2.15, -0.1);
  put(g, kit.plane(1.22, 0.28, marquee), 0, 2.15, 0.272);
  put(g, kit.box(1.34, 0.05, 0.78, teal), 0, 2.35, -0.1);
  // The globe on a short stand, with two rings around it.
  put(g, kit.cylinder(0.05, 0.08, 0.16, dark), 0, 2.46, -0.1);
  put(g, kit.sphere(0.22, kit.lambert('#1B7FA8', C.teal, 0.5)), 0, 2.76, -0.1);
  for (const [tilt, turn] of [[Math.PI / 2, 0], [0.5, Math.PI / 2]] as const) {
    const ring = put(g, kit.shaped('globe-ring', () => new TorusGeometry(0.26, 0.012, 6, 24), kit.basic(C.teal)), 0, 2.76, -0.1);
    ring.rotation.x = tilt;
    ring.rotation.y = turn;
  }
  // The cable: out of a port on the front panel, a loop on the floor, then up the side wall side of the cabinet to the ceiling.
  const cable = kit.shaped(
    'online-cable',
    () =>
      new TubeGeometry(
        new CatmullRomCurve3([
          new Vector3(0.52, 0.5, 0.49),
          new Vector3(0.62, 0.3, 0.7),
          new Vector3(0.45, 0.06, 0.85),
          new Vector3(0.2, 0.05, 0.7),
          new Vector3(-0.3, 0.1, 0.6),
          new Vector3(-0.7, 0.2, 0.3),
          new Vector3(-0.72, 0.9, -0.2),
          new Vector3(-0.72, 2.5, -0.35),
          new Vector3(-0.7, 3.95, -0.4),
        ]),
        48,
        0.035,
        8,
        false,
      ),
    kit.lambert('#0B1030', C.teal, 0.25),
  );
  g.add(cable);
  // The plug: a gold-tipped block where the cable meets the cabinet.
  put(g, kit.box(0.12, 0.09, 0.08, kit.lambert('#1A2A55')), 0.52, 0.5, 0.5);
  put(g, kit.box(0.08, 0.05, 0.03, kit.basic(C.gold)), 0.52, 0.5, 0.55);
  tagMachine(g, 'online');
  return g;
}

/**
 * The help kiosk: a slim, tall info terminal in pale blue with a hooded portrait screen, a shelf
 * with a keyboard and a round help button, and a rack of leaflets. Clearly not a game cabinet.
 * @param assets - Shared assets.
 * @param screen - Material carrying the live CRT texture.
 * @param marquee - Material carrying the marquee text texture.
 * @returns The group, tagged as the kiosk.
 */
export function buildKioskMachine(assets: MachineAssets, screen: Material, marquee: Material): Group {
  const { kit } = assets;
  const g = new Group();
  const body = kit.lambert('#3448B8');
  const pale = kit.lambert('#DDE6FF', '#9DB4FF', 0.25);
  const dark = kit.lambert('#05081E');
  const orange = kit.lambert(C.orange, C.orange, 0.6);
  put(g, kit.box(0.96, 0.08, 0.76, kit.lambert('#07050F')), 0, 0.04, 0);
  put(g, kit.box(0.84, 1.0, 0.66, body), 0, 0.58, 0);
  put(g, kit.box(0.86, 0.04, 0.68, pale), 0, 1.08, 0);
  // Leaflet rack on the front of the base: three slots with coloured leaflets.
  for (let i = 0; i < 3; i++) {
    put(g, kit.box(0.2, 0.3, 0.05, dark), -0.25 + i * 0.25, 0.6, 0.345);
    put(g, kit.box(0.15, 0.22, 0.02, kit.lambert([C.cherryGlow, C.gold, C.mint][i] ?? C.gold, [C.cherryGlow, C.gold, C.mint][i] ?? C.gold, 0.4)), -0.25 + i * 0.25, 0.62, 0.375);
  }
  // Keyboard shelf.
  const shelf = new Group();
  shelf.position.set(0, 1.14, 0.38);
  shelf.rotation.x = 0.22;
  g.add(shelf);
  put(shelf, kit.box(0.84, 0.07, 0.36, kit.lambert('#CFD9FF')), 0, 0, 0);
  for (let row = 0; row < 2; row++) for (let i = 0; i < 6; i++) put(shelf, kit.box(0.09, 0.025, 0.07, dark), -0.3 + i * 0.12, 0.05, -0.05 + row * 0.1);
  put(shelf, kit.cylinder(0.07, 0.08, 0.05, orange), 0.3, 0.06, 0.09);
  // The head: a hood over a portrait screen.
  put(g, kit.box(0.84, 0.98, 0.5, body), 0, 1.6, -0.08);
  put(g, kit.box(0.7, 0.86, 0.06, dark), 0, 1.5, 0.22);
  const s = ROOM_CONFIG.screens.kiosk;
  put(g, kit.plane(s.width, s.height, screen), s.center[0], s.center[1], s.center[2]);
  put(g, kit.box(0.88, 0.05, 0.3, pale), 0, 2.02, 0.12);
  put(g, kit.box(0.84, 0.34, 0.5, body), 0, 2.2, -0.08);
  put(g, kit.plane(0.8, 0.28, marquee), 0, 2.2, 0.172);
  put(g, kit.box(0.88, 0.05, 0.54, pale), 0, 2.39, -0.08);
  // A lit "i" lamp on top, so it reads as an information point from across the room.
  put(g, kit.cylinder(0.11, 0.11, 0.03, kit.basic('#FFFFFF')), 0, 2.45, -0.08);
  put(g, kit.box(0.03, 0.08, 0.04, kit.basic('#3448B8')), 0, 2.47, -0.06);
  tagMachine(g, 'kiosk');
  return g;
}
