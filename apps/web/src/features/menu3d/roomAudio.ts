import { mixCutoff, pickWeighted, roomSoundMap } from '../../rendering/room/soundMap';
import type { Vec3 } from '../../rendering/room';
import { loadSettings } from '../../storage';
import { MENU3D_CONFIG } from './config';

/**
 * Plays a one-shot sound, if sound is on. Call it only from a user gesture so the browser allows it.
 * There is no shared audio service yet, so this tiny helper stands in for it and honours the same
 * remembered on/off setting.
 * @param id - The sound id, for example "coin".
 * @returns Nothing.
 */
export function playSound(id: string): void {
  if (!loadSettings().soundOn || typeof Audio === 'undefined') return;
  try {
    const audio = new Audio(`/sounds/${id}.wav`);
    audio.volume = MENU3D_CONFIG.sfxVolume;
    void audio.play().catch(() => undefined);
  } catch {
    // Audio is a nicety; never let it break the menu.
  }
}

/** The live sound of the room: what is left to control from outside. */
export interface RoomMix {
  /** Moves the listener (the camera) so nearer machines get louder and the mix pans. */
  readonly setListener: (position: Vec3, lookAt: Vec3) => void;
  /** Fades the whole room to a level (0 to 1 of its normal volume) over some seconds; used to duck it behind a screen and bring it back. */
  readonly setLevel: (level: number, seconds: number) => void;
  /** Stops everything and frees the audio context. */
  readonly stop: () => void;
}

/** Sounds the room needs, fetched and decoded when the mix starts. */
const LOOP_IDS = ['room_ambience', 'game_shooter', 'game_platformer', 'game_racer', 'game_fighter'] as const;
const ONE_SHOT_IDS = ['coin_tray', 'joystick_rattle', 'button_mash', 'pinball_bumper', 'pinball_flipper', 'ball_roll', 'claw_whirr', 'puck_clack', 'prize_chime', 'crowd_ooh'] as const;

/**
 * Starts the positional mix of the room: the bed of air-conditioning and crowd murmur, an
 * attract-mode loop at every machine, and random one-shots from the people playing. Each sound
 * comes from its place in the room through a panner, so machines near the camera are louder and
 * the stereo picture changes as the camera moves; a low-pass filter on the whole mix opens as the
 * camera nears the hero screen. Call it from a user gesture. Returns null when sound is off or the
 * browser has no Web Audio.
 * @returns The mix, or null.
 */
export function startRoomMix(): RoomMix | null {
  if (!loadSettings().soundOn || typeof AudioContext === 'undefined') return null;
  let context: AudioContext;
  try {
    context = new AudioContext();
  } catch {
    return null;
  }
  const map = roomSoundMap();
  const master = context.createGain();
  master.gain.value = MENU3D_CONFIG.mixVolume;
  const filter = context.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = mixCutoff(9);
  filter.Q.value = 0.4;
  master.connect(filter).connect(context.destination);
  const buffers = new Map<string, AudioBuffer>();
  const sources: AudioBufferSourceNode[] = [];
  let stopped = false;
  let timer = 0;

  /**
   * Creates a panner at a place in the room, wired to the master mix.
   * @param x - World x.
   * @param y - World y.
   * @param z - World z.
   * @param gain - Loudness of this source.
   * @returns The node to connect a source to.
   */
  function speakerAt(x: number, y: number, z: number, gain: number): AudioNode {
    const panner = context.createPanner();
    panner.panningModel = 'equalpower';
    panner.distanceModel = 'inverse';
    panner.refDistance = 1.6;
    panner.rolloffFactor = 1.5;
    panner.positionX.value = x;
    panner.positionY.value = y;
    panner.positionZ.value = z;
    const level = context.createGain();
    level.gain.value = gain;
    level.connect(panner).connect(master);
    return level;
  }

  /**
   * Plays a decoded sound once or looping into a node.
   * @param id - Sound id.
   * @param into - Where to send it.
   * @param loop - True to loop.
   * @param offset - Where in the buffer to start (so loops of the same game do not play in step).
   * @returns Nothing.
   */
  function play(id: string, into: AudioNode, loop: boolean, offset = 0): void {
    const buffer = buffers.get(id);
    if (!buffer || stopped) return;
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.loop = loop;
    source.connect(into);
    source.start(0, offset % buffer.duration);
    sources.push(source);
    if (!loop) source.onended = () => sources.splice(sources.indexOf(source), 1);
  }

  /**
   * Fires a random one-shot from a random spot, then schedules the next a moment later.
   * @returns Nothing.
   */
  function fireEvent(): void {
    if (stopped) return;
    const spot = map.spots[Math.floor(Math.random() * map.spots.length)];
    if (spot) {
      const id = pickWeighted(spot.sounds, Math.random());
      if (id) play(id, speakerAt(spot.x, spot.y, spot.z, 0.9), false);
    }
    timer = window.setTimeout(fireEvent, 500 + Math.random() * 2200);
  }

  /**
   * Fetches and decodes one sound; a failure just leaves that sound out.
   * @param id - Sound id.
   * @returns A promise that always resolves.
   */
  async function load(id: string): Promise<void> {
    try {
      const response = await fetch(`/sounds/${id}.wav`);
      buffers.set(id, await context.decodeAudioData(await response.arrayBuffer()));
    } catch {
      // Missing or undecodable: skip it.
    }
  }

  void Promise.all([...LOOP_IDS, ...ONE_SHOT_IDS].map(load)).then(() => {
    if (stopped) return;
    const bed = context.createGain();
    bed.gain.value = 0.55;
    bed.connect(master);
    play('room_ambience', bed, true);
    map.loops.forEach((loop, i) => play(loop.sound, speakerAt(loop.x, loop.y, loop.z, MENU3D_CONFIG.machineLoopGain), true, i * 1.3));
    timer = window.setTimeout(fireEvent, 600);
  });

  return {
    setListener: (position, lookAt) => {
      if (stopped) return;
      const l = context.listener;
      const fx = lookAt[0] - position[0];
      const fy = lookAt[1] - position[1];
      const fz = lookAt[2] - position[2];
      const length = Math.hypot(fx, fy, fz) || 1;
      const now = context.currentTime;
      l.positionX.setTargetAtTime(position[0], now, 0.05);
      l.positionY.setTargetAtTime(position[1], now, 0.05);
      l.positionZ.setTargetAtTime(position[2], now, 0.05);
      l.forwardX.setTargetAtTime(fx / length, now, 0.05);
      l.forwardY.setTargetAtTime(fy / length, now, 0.05);
      l.forwardZ.setTargetAtTime(fz / length, now, 0.05);
      const distance = Math.hypot(position[0] - map.hero.x, position[1] - map.hero.y, position[2] - map.hero.z);
      filter.frequency.setTargetAtTime(mixCutoff(distance), now, 0.15);
    },
    setLevel: (level, seconds) => {
      if (stopped) return;
      const now = context.currentTime;
      master.gain.cancelScheduledValues(now);
      master.gain.setTargetAtTime(Math.max(0, level) * MENU3D_CONFIG.mixVolume, now, Math.max(0.01, seconds) / 3);
      // A suspended context (the tab was not active when the room appeared) wakes up on the next gesture.
      if (level > 0 && context.state === 'suspended') void context.resume().catch(() => undefined);
    },
    stop: () => {
      stopped = true;
      window.clearTimeout(timer);
      for (const source of sources) {
        try {
          source.stop();
        } catch {
          // Already stopped.
        }
      }
      void context.close().catch(() => undefined);
    },
  };
}
