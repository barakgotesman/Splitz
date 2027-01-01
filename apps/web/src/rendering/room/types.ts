/** A point or direction in room space: x right, y up, z towards the viewer. */
export type Vec3 = readonly [number, number, number];

/** The machines in the room that a tap can land on. Each one is a menu destination. */
export type MachineId = 'hero' | 'twoStick' | 'online' | 'hiScore' | 'kiosk';

/** Every machine id, in menu order: hero, two-stick, online, scoreboard, help kiosk. */
export const MACHINE_IDS: readonly MachineId[] = ['hero', 'twoStick', 'online', 'hiScore', 'kiosk'];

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
  /** The product name, shown on the hero cabinet. */
  readonly marquee: string;
  /** The destination name of each machine, drawn on its marquee and its attract screen. */
  readonly machines: Readonly<Record<MachineId, string>>;
  /** Attract-mode line under the name on the hero screen. */
  readonly attract: string;
  /** Boot line on a machine screen. */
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
  | { readonly kind: 'ready' }
  /** The screen switching off: the picture collapses to a line and a dot. `progress` runs 0 to 1. */
  | { readonly kind: 'powerOff'; readonly progress: number };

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
  /** Called when the pointer moves over a machine (or away from all of them, with null). Mouse only. */
  readonly onHover: (machine: MachineId | null) => void;
  /** How much to build: the full room, or a reduced one (no crowd, no ceiling fittings, fewer lights) for devices that failed the full build. */
  readonly scene: 'full' | 'reduced';
  /** Called when the graphics context is lost or comes back. */
  readonly onContext: (event: 'lost' | 'restored') => void;
  /** Called whenever the drawing size changes, with width / height. */
  readonly onAspect: (aspect: number) => void;
  /** Called while a finger or mouse drags on the room: horizontal movement in CSS pixels, and the canvas width. */
  readonly onDrag: (dxPx: number, widthPx: number) => void;
  /** Called when the drag ends, with the horizontal release speed in CSS pixels per millisecond. */
  readonly onDragEnd: (velocityPxPerMs: number) => void;
}

/** What a room renderer offers its React wrapper. */
export interface RoomRenderer {
  /** Puts the camera at a pose. `sway` (0 to 1) scales the idle drift added on top. */
  readonly setPose: (pose: CameraPose, sway: number) => void;
  /** Changes what one machine's screen shows. */
  readonly setScreen: (machine: MachineId, content: ScreenContent) => void;
  /** Marks the machine that is focused, hovered or selected, so it lights up more. Null clears it. */
  readonly setFocus: (machine: MachineId | null) => void;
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
