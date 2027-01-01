/** A point or direction in room space: x right, y up, z towards the viewer. */
export type Vec3 = readonly [number, number, number];

/** The machines in the room that a tap can land on. */
export type MachineId = 'hero' | 'twoStick' | 'hiScore' | 'claw';

/** Every machine id, hero first. */
export const MACHINE_IDS: readonly MachineId[] = ['hero', 'twoStick', 'hiScore', 'claw'];

/** A camera placement. The renderer applies it as is; it never decides where the camera should be. */
export interface CameraPose {
  /** Where the eye is. */
  readonly position: Vec3;
  /** The point it looks at. */
  readonly lookAt: Vec3;
  /** Which way is up on screen (need not be exactly perpendicular to the view). */
  readonly up: Vec3;
  /** Vertical field of view in degrees. */
  readonly fov: number;
}

/** A flat rectangle in space that the camera can fly to and fill the viewport with. */
export interface ScreenTarget {
  /** Middle of the rectangle. */
  readonly center: Vec3;
  /** Unit vector pointing out of the rectangle towards the viewer. */
  readonly normal: Vec3;
  /** Unit vector along the rectangle's vertical edge, pointing up. */
  readonly up: Vec3;
  /** Width in world units. */
  readonly width: number;
  /** Height in world units. */
  readonly height: number;
}

/** Every piece of text drawn inside the room. It comes from locale keys; the renderer has no strings. */
export interface RoomLabels {
  /** Text on the hero marquee. */
  readonly marquee: string;
  /** Big neon sign, left. */
  readonly signArcade: string;
  /** Big neon sign, right. */
  readonly signPlay: string;
  /** Title of the high-score machine. */
  readonly signHiScore: string;
  /** Attract-mode line on the hero screen. */
  readonly attract: string;
  /** Boot line on the hero screen. */
  readonly insertCoin: string;
  /** Word above the loading bar. */
  readonly loading: string;
  /** Word shown when loading is finished. */
  readonly ready: string;
}

/** What the hero CRT is showing. */
export type ScreenContent =
  | { readonly kind: 'attract' }
  | { readonly kind: 'insertCoin' }
  | { readonly kind: 'loading'; readonly progress: number }
  | { readonly kind: 'ready' };

/** One intersection of a tap ray, reduced to what picking needs. */
export interface PickHit {
  /** Distance from the camera. */
  readonly distance: number;
  /** The machine the hit object belongs to, or null for room furniture, walls and glow. */
  readonly machine: MachineId | null;
}

/** Options for {@link createRoomRenderer}. */
export interface RoomRendererOptions {
  /** True to skip idle sway, flicker and blinking. */
  readonly reducedMotion: boolean;
  /** Text direction of the drawn text. The room itself never mirrors. */
  readonly dir: 'ltr' | 'rtl';
  /** Strings to draw. */
  readonly labels: RoomLabels;
  /** Called with the machine a tap landed on. */
  readonly onPick: (machine: MachineId) => void;
  /** Called whenever the drawing size changes, with width / height. */
  readonly onAspect: (aspect: number) => void;
}

/** What a room renderer offers its React wrapper. */
export interface RoomRenderer {
  /** Puts the camera at a pose. `sway` (0 to 1) scales the idle drift added on top. */
  readonly setPose: (pose: CameraPose, sway: number) => void;
  /** Changes what the hero screen shows. */
  readonly setScreen: (content: ScreenContent) => void;
  /** Replaces the strings and text direction, redrawing every sign. */
  readonly setLabels: (labels: RoomLabels, dir: 'ltr' | 'rtl') => void;
  /** Pauses or resumes drawing (paused while the DOM covers the canvas). */
  readonly setPaused: (paused: boolean) => void;
  /** Re-reads the canvas size and redraws. */
  readonly resize: () => void;
  /** Number of draw calls of the last frame, for the performance check. */
  readonly drawCalls: () => number;
  /** Frees every WebGL resource. The renderer must not be used afterwards. */
  readonly dispose: () => void;
}
