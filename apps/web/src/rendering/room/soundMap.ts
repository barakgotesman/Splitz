import { ROOM_CONFIG } from './config';
import { CROWD } from './crowdConfig';
import { fillerCabinets } from './rows';
import { heroScreenTarget, machinePlacement, rowSlot } from './layout';
import type { MachineId } from './types';

/** A machine that plays a looping attract-mode sound from its place in the room. */
export interface LoopSource {
  /** Sound id in the manifest, for example "game_shooter". */
  readonly sound: string;
  /** World x. */
  readonly x: number;
  /** World y (the height of the speaker). */
  readonly y: number;
  /** World z. */
  readonly z: number;
}

/** A place where one-shot sounds happen (a person playing, a machine doing something). */
export interface EventSpot {
  /** The sounds that can happen here, with how likely each is (weights). */
  readonly sounds: readonly (readonly [string, number])[];
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

/** Everything that makes sound in the room. */
export interface SoundMap {
  /** Looping machine sounds. */
  readonly loops: readonly LoopSource[];
  /** Where one-shots fire. */
  readonly spots: readonly EventSpot[];
  /** The hero screen, so the mix can open up as the camera nears it. */
  readonly hero: { readonly x: number; readonly y: number; readonly z: number };
}

const ROLE_SOUNDS: Record<string, readonly (readonly [string, number])[]> = {
  joystick: [['joystick_rattle', 4], ['button_mash', 4], ['coin_tray', 1]],
  watcher: [['crowd_ooh', 2]],
  pinball: [['pinball_bumper', 4], ['pinball_flipper', 4], ['ball_roll', 1]],
  hockey: [['puck_clack', 6]],
  claw: [['claw_whirr', 2], ['prize_chime', 1], ['coin_tray', 1]],
  walker: [],
};

/**
 * Works out every sound source in the room from the same layout the scene is built from: each
 * repeated cabinet plays the loop of its game, each person makes the sounds of what they are doing,
 * and the props add their own. Pure: it depends only on configuration, so it can be tested.
 * @returns The sound map.
 */
export function roomSoundMap(): SoundMap {
  const loops: LoopSource[] = fillerCabinets().map((c) => ({ sound: `game_${c.game}`, x: c.x, y: 1.5, z: c.z }));
  // The menu machines hum their own attract loops too, so the room sounds the same wherever you stand.
  const menuLoops: readonly (readonly [Exclude<MachineId, 'hero'>, string])[] = [['twoStick', 'game_fighter'], ['online', 'game_platformer'], ['hiScore', 'game_shooter'], ['kiosk', 'game_racer']];
  for (const [id, sound] of menuLoops) {
    const { x, z } = machinePlacement(id);
    loops.push({ sound, x, y: 1.5, z });
  }
  const racer = rowSlot(ROOM_CONFIG.props.racer.side, ROOM_CONFIG.props.racer.slot);
  loops.push({ sound: 'game_racer', x: racer[0], y: 1.4, z: racer[1] });
  const spots: EventSpot[] = [];
  for (const person of CROWD) {
    const sounds = ROLE_SOUNDS[person.role] ?? [];
    if (sounds.length === 0) continue;
    const place = person.place;
    if (place.kind === 'at') spots.push({ sounds, x: place.x, y: 1.1, z: place.z });
    else {
      const [cx, cz] = rowSlot(place.side, place.slot);
      spots.push({ sounds, x: cx - place.side * 1.2, y: 1.1, z: cz + (place.dz ?? 0) });
    }
  }
  const pin = rowSlot(ROOM_CONFIG.props.pinball.side, ROOM_CONFIG.props.pinball.slot);
  spots.push({ sounds: [['pinball_bumper', 3], ['ball_roll', 1]], x: pin[0], y: 1, z: pin[1] });
  const target = heroScreenTarget();
  return { loops, spots, hero: { x: target.center[0], y: target.center[1], z: target.center[2] } };
}

/**
 * Picks one sound from a weighted list.
 * @param sounds - Sound ids with weights.
 * @param roll - A random number in [0, 1).
 * @returns The chosen id, or null when the list is empty.
 */
export function pickWeighted(sounds: readonly (readonly [string, number])[], roll: number): string | null {
  const total = sounds.reduce((sum, [, w]) => sum + w, 0);
  if (total <= 0) return null;
  let at = roll * total;
  for (const [id, w] of sounds) {
    at -= w;
    if (at < 0) return id;
  }
  return sounds[sounds.length - 1]?.[0] ?? null;
}

/**
 * How open the room mix should be as the listener nears the hero screen: a low-pass cutoff that
 * rises from muffled (far, in the doorway) to bright (right at the screen). Exponential, so the
 * change sounds even.
 * @param distance - Distance from the listener to the hero screen.
 * @returns The cutoff frequency in Hz.
 */
export function mixCutoff(distance: number): number {
  const near = 1.2;
  const far = 9;
  const t = Math.min(1, Math.max(0, (far - distance) / (far - near)));
  return 1500 * Math.pow(16000 / 1500, t);
}
