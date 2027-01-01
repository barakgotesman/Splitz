import { Group } from 'three';
import type { Mesh } from 'three';
import { CROWD } from './crowdConfig';
import type { CrowdSpec } from './crowdConfig';
import type { Kit } from './kit';
import { rowSlot } from './layout';

/** One person with the joints the animation moves. */
interface Person {
  readonly spec: CrowdSpec;
  readonly root: Group;
  /** Everything above the hips: torso, head and arms. Leans and sways. */
  readonly upper: Group;
  readonly head: Group;
  readonly armL: Group;
  readonly armR: Group;
  readonly legL: Group | null;
  readonly legR: Group | null;
  /** Where the person stands (walkers move away from it). */
  readonly home: { readonly x: number; readonly z: number; readonly turn: number };
}

/** The crowd, ready to add to the scene. */
export interface Crowd {
  /** All the people. */
  readonly group: Group;
  /** Moves every joint for the given time. */
  readonly update: (seconds: number) => void;
  /** Where people stand, for placing their sounds. */
  readonly spots: readonly { readonly x: number; readonly z: number; readonly role: CrowdSpec['role'] }[];
}

const HIP = 0.85;

/**
 * Adds a mesh to a group at a local position.
 * @param parent - Group to add to.
 * @param mesh - The mesh.
 * @param x - Local x.
 * @param y - Local y.
 * @param z - Local z.
 * @returns The mesh.
 */
function put(parent: Group, mesh: Mesh, x: number, y: number, z: number): Mesh {
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}

/**
 * Where a person stands and which way they face.
 * @param spec - The person.
 * @returns Floor position and rotation about the vertical axis.
 */
function resolvePlace(spec: CrowdSpec): { x: number; z: number; turn: number } {
  const place = spec.place;
  if (place.kind === 'at') return { x: place.x, z: place.z, turn: place.turn };
  const [cx, cz] = rowSlot(place.side, place.slot);
  // Stand in the aisle in front of the cabinet, facing it.
  return { x: cx - place.side * (1.2 + (place.dx ?? 0)), z: cz + (place.dz ?? 0), turn: place.side * (Math.PI / 2) };
}

/**
 * Builds one person from primitives: a torso, head, hair, two arms on shoulder pivots and trousers
 * (two legs on hip pivots for someone who walks). Proportions follow the person's height.
 * @param kit - Kit of tools.
 * @param spec - The person.
 * @returns The person with their joints.
 */
function buildPerson(kit: Kit, spec: CrowdSpec): Person {
  const s = spec.height / 1.75;
  const root = new Group();
  root.scale.setScalar(s);
  const home = resolvePlace(spec);
  root.position.set(home.x, 0, home.z);
  root.rotation.y = home.turn;

  const top = kit.lambert(spec.top, spec.top, 0.07);
  const bottom = kit.lambert(spec.bottom, spec.bottom, 0.02);
  const skin = kit.lambert(spec.skin, spec.skin, 0.1);
  const hair = kit.lambert(spec.hair);

  const walker = spec.role === 'walker';
  let legL: Group | null = null;
  let legR: Group | null = null;
  if (walker) {
    legL = new Group();
    legR = new Group();
    for (const [leg, x] of [[legL, -0.09], [legR, 0.09]] as const) {
      leg.position.set(x, HIP, 0);
      put(leg, kit.box(0.16, HIP, 0.18, bottom), 0, -HIP / 2, 0);
      root.add(leg);
    }
  } else {
    put(root, kit.box(0.36, HIP, 0.2, bottom), 0, HIP / 2, 0);
  }

  const upper = new Group();
  upper.position.set(0, HIP, 0);
  root.add(upper);
  put(upper, kit.box(0.38, 0.55, 0.22, top), 0, 0.275, 0);
  const head = new Group();
  head.position.set(0, 0.7, 0);
  upper.add(head);
  put(head, kit.sphere(0.12, skin), 0, 0.12, 0);
  switch (spec.hairStyle) {
    case 'short':
      put(head, kit.box(0.25, 0.1, 0.26, hair), 0, 0.22, -0.01);
      break;
    case 'long':
      put(head, kit.box(0.26, 0.1, 0.27, hair), 0, 0.22, -0.01);
      put(head, kit.box(0.26, 0.32, 0.1, hair), 0, 0.08, -0.11);
      break;
    case 'bun':
      put(head, kit.box(0.25, 0.1, 0.26, hair), 0, 0.22, -0.01);
      put(head, kit.sphere(0.06, hair), 0, 0.3, -0.09);
      break;
    case 'cap':
      put(head, kit.cylinder(0.135, 0.135, 0.07, top, 8), 0, 0.23, 0);
      put(head, kit.box(0.2, 0.02, 0.12, top), 0, 0.2, 0.15);
      break;
    case 'none':
      break;
  }
  if (spec.backpack) put(upper, kit.box(0.3, 0.38, 0.12, kit.lambert(spec.backpack, spec.backpack, 0.1)), 0, 0.3, -0.17);

  const arms: Group[] = [];
  for (const x of [-0.24, 0.24]) {
    const arm = new Group();
    arm.position.set(x, 0.5, 0);
    put(arm, kit.box(0.09, 0.56, 0.1, top), 0, -0.26, 0);
    put(arm, kit.box(0.08, 0.1, 0.09, skin), 0, -0.57, 0);
    upper.add(arm);
    arms.push(arm);
  }
  return { spec, root, upper, head, armL: arms[0] as Group, armR: arms[1] as Group, legL, legR, home };
}

/**
 * A short burst signal: zero most of the time, a few seconds of 1 now and then, different per person.
 * @param t - Time in seconds.
 * @param phase - The person's phase.
 * @param period - Average seconds between bursts.
 * @returns A number from 0 to 1.
 */
function burst(t: number, phase: number, period: number): number {
  return Math.max(0, Math.sin((t / period) * Math.PI * 2 + phase * 3.1)) ** 3;
}

/**
 * Moves one person's joints for a moment in time. Each role has its own body language; every
 * signal is offset by the person's phase so nobody moves in step.
 * @param p - The person.
 * @param t - Time in seconds.
 * @returns Nothing.
 */
function animate(p: Person, t: number): void {
  const ph = p.spec.phase;
  const sway = Math.sin(t * 0.7 + ph);
  switch (p.spec.role) {
    case 'joystick': {
      // Right hand on the stick, jolting; left hand hammering the buttons in bursts; head following the screen.
      const play = burst(t, ph, 3.2);
      p.upper.rotation.x = 0.16 + 0.05 * Math.sin(t * 1.3 + ph) + 0.06 * play;
      p.upper.rotation.z = 0.04 * sway + 0.03 * Math.sin(t * 7 + ph) * play;
      p.armR.rotation.x = -1.05 + 0.3 * Math.sin(t * 5.2 + ph) * (0.4 + play);
      p.armR.rotation.z = -0.08 + 0.18 * Math.sin(t * 4.1 + ph * 2) * (0.4 + play);
      p.armL.rotation.x = -1.0 + 0.22 * Math.abs(Math.sin(t * 9 + ph * 3)) * (0.2 + play);
      p.head.rotation.y = 0.14 * Math.sin(t * 0.6 + ph);
      p.head.rotation.x = -0.12 + 0.08 * Math.sin(t * 1.4 + ph) - 0.08 * play;
      p.root.position.x = p.home.x + 0.015 * sway;
      break;
    }
    case 'watcher': {
      // Hands down or in front, weight shifting, head nodding; now and then an arm-raised cheer.
      const cheer = burst(t, ph, 9);
      p.upper.rotation.z = 0.05 * sway;
      p.upper.rotation.x = 0.06;
      p.armL.rotation.x = -0.25 - 2.3 * cheer;
      p.armR.rotation.x = -0.45 - 2.0 * cheer;
      p.armL.rotation.z = 0.12 + 0.3 * cheer;
      p.armR.rotation.z = -0.12 - 0.3 * cheer;
      p.head.rotation.y = 0.2 * Math.sin(t * 0.45 + ph);
      p.head.rotation.x = -0.1 + 0.1 * Math.sin(t * 1.1 + ph) - 0.2 * cheer;
      break;
    }
    case 'pinball': {
      // Both hands on the flipper buttons, hips bumping the machine.
      const action = burst(t, ph, 4.5);
      p.upper.rotation.x = 0.2 + 0.05 * action;
      p.upper.rotation.z = 0.07 * Math.sin(t * 3.2 + ph) * (0.3 + action);
      p.armL.rotation.x = -0.9 + 0.1 * Math.sin(t * 11 + ph) * action;
      p.armR.rotation.x = -0.9 + 0.1 * Math.sin(t * 10 + ph + 1) * action;
      p.head.rotation.x = -0.18 + 0.05 * Math.sin(t * 1.6 + ph);
      p.head.rotation.y = 0.1 * Math.sin(t * 0.8 + ph);
      break;
    }
    case 'hockey': {
      // Leaning over the table, the mallet arm sweeping back and forth.
      const rally = 0.5 + 0.5 * Math.sin(t * 0.4 + ph);
      p.upper.rotation.x = 0.35 + 0.08 * Math.sin(t * 3 + ph);
      p.armR.rotation.x = -1.15 + 0.5 * Math.sin(t * 4.3 + ph) * (0.4 + rally);
      p.armR.rotation.z = -0.1 + 0.25 * Math.sin(t * 2.7 + ph) * rally;
      p.armL.rotation.x = -0.35;
      p.head.rotation.x = -0.2;
      p.head.rotation.y = 0.15 * Math.sin(t * 2.1 + ph);
      break;
    }
    case 'claw': {
      // On tiptoe-ish, hand on the stick, head tilting up to watch the claw.
      const reach = burst(t, ph, 7);
      p.upper.rotation.x = 0.1 + 0.08 * reach;
      p.armR.rotation.x = -1.1 + 0.2 * Math.sin(t * 2.3 + ph) * (0.3 + reach);
      p.armL.rotation.x = -0.9 + 0.1 * Math.sin(t * 6 + ph) * reach;
      p.head.rotation.x = -0.3 + 0.1 * Math.sin(t * 1.2 + ph);
      p.head.rotation.y = 0.1 * Math.sin(t * 0.7 + ph);
      break;
    }
    case 'walker': {
      // A slow stroll up and down the aisle, turning at each end.
      const leg = 4.4;
      const cycle = (t * 0.55 + ph) % (leg * 2);
      const forward = cycle < leg;
      const along = forward ? cycle : leg * 2 - cycle;
      p.root.position.z = p.home.z - along + leg / 2 - 2.0;
      p.root.position.x = p.home.x;
      p.root.rotation.y = forward ? Math.PI : 0;
      const step = Math.sin(t * 5.4);
      if (p.legL && p.legR) {
        p.legL.rotation.x = step * 0.5;
        p.legR.rotation.x = -step * 0.5;
      }
      p.armL.rotation.x = -step * 0.45;
      p.armR.rotation.x = step * 0.45;
      p.upper.rotation.x = 0.04;
      p.upper.rotation.z = 0.03 * step;
      p.root.position.y = Math.abs(Math.cos(t * 5.4)) * 0.025;
      p.head.rotation.y = 0.25 * Math.sin(t * 0.5);
      break;
    }
  }
}

/**
 * Builds the crowd: people playing at the machines, watching over shoulders, pairing up at the
 * air hockey table and strolling down the aisle. In low-power mode only every other person is built.
 * @param kit - Kit of tools (shared geometry and materials, so people are cheap).
 * @param lite - True to build half the crowd for slower devices.
 * @returns The crowd.
 */
export function buildCrowd(kit: Kit, lite: boolean): Crowd {
  const group = new Group();
  const people: Person[] = [];
  CROWD.forEach((spec, i) => {
    if (lite && i % 2 === 1 && spec.role !== 'hockey') return;
    const person = buildPerson(kit, spec);
    group.add(person.root);
    people.push(person);
  });
  return {
    group,
    update: (seconds) => {
      for (const p of people) animate(p, seconds);
    },
    spots: people.map((p) => ({ x: p.home.x, z: p.home.z, role: p.spec.role })),
  };
}
