/** Tunables of the 3D arcade room. World units are about a metre. Palette is the Splitz palette. */
export const ROOM_CONFIG = {
  /** Maximum device pixel ratio; above this the extra sharpness is not worth the fill cost. */
  maxPixelRatio: 2,
  colors: {
    indigo: '#1E1A2E',
    deepIndigo: '#15112A',
    night: '#07050F',
    cobalt: '#3B49DF',
    cherry: '#CC004B',
    cherryGlow: '#FF2A6D',
    gold: '#FFC700',
    mint: '#05FFA1',
    warm: '#FFB56B',
    violet: '#8A3BFF',
    teal: '#18E0E0',
    orange: '#FF7A1A',
  },
  /** The room shell: a long hall, the end wall behind the hero cabinet. */
  shell: { halfWidth: 4.2, backZ: -5.2, frontZ: 10, height: 3.9 },
  /** Fog: deep indigo haze so the far end of the aisle fades into coloured darkness. */
  fog: { color: '#0A0716', density: 0.05 },
  /** How many carpet texture repeats span the floor. */
  carpetRepeat: { x: 2.9, y: 5.8 },
  /** Sizes of the canvas textures. */
  textures: { carpet: 1024, wall: 1024, sign: 512, marqueeW: 1024, marqueeH: 320, screenW: 768, screenH: 692, machineScreenW: 640 },
  /** Idle camera drift in world units and its speeds (radians per second). */
  sway: { x: 0.06, y: 0.03, z: 0.05, speedX: 0.37, speedY: 0.53, speedZ: 0.29 },
  /** Where the hero cabinet stands: at the end of the aisle, facing the doorway. */
  heroPosition: [0, 0, -3.9] as const,
  /** Hero CRT screen in the hero's own space: size and the backward tilt that makes it face slightly upwards. */
  heroScreen: { width: 1, height: 0.9, center: [0, 1.62, 0.47] as const, tiltUp: 0.17 },
  /**
   * Every tappable machine's screen in the machine's own space (+z is its front): size, centre and the
   * backward tilt. The camera flight, the screen mesh and the screen texture all read these numbers.
   */
  screens: {
    hero: { width: 1, height: 0.9, center: [0, 1.62, 0.47] as const, tiltUp: 0.17 },
    twoStick: { width: 0.66, height: 0.62, center: [0, 1.5, 0.302] as const, tiltUp: 0 },
    online: { width: 0.74, height: 0.66, center: [0, 1.5, 0.342] as const, tiltUp: 0 },
    hiScore: { width: 0.94, height: 0.94, center: [0, 1.55, 0.378] as const, tiltUp: 0 },
    kiosk: { width: 0.58, height: 0.74, center: [0, 1.5, 0.282] as const, tiltUp: 0 },
  },
  /** The two rows of cabinets down the walls: distance of each row from the aisle centre, the first slot and the spacing along it. */
  rows: { x: 2.7, firstZ: 3.7, spacing: 1.1, count: 8 },
  /** Hand-built tappable machines that take a slot in a row. `side` -1 is the left wall, 1 the right; `slot` counts from the doorway end. */
  specials: {
    twoStick: { side: -1, slot: 4 },
    hiScore: { side: -1, slot: 5 },
    online: { side: 1, slot: 4 },
    kiosk: { side: 1, slot: 5 },
    claw: { side: 1, slot: 2 },
  },
  /** Slots taken by hand-built scenery props (not tappable), so the repeated cabinets leave them free. */
  props: {
    pinball: { side: 1, slot: 3 },
    vending: { side: -1, slot: 6 },
    racer: { side: -1, slot: 7 },
    airHockey: { side: 1, slot: 6 },
  },
  /** The pulsing glow that marks a tappable machine: how strong it pulses, how fast, and how much brighter a focused machine is. */
  pulse: { amount: 0.28, speed: 2.1, focusBoost: 1.9 },
  /** Touch and mouse: how far a press may move and still count as a tap. */
  gesture: { dragThresholdPx: 8 },
  /** Brightness of the flicker of neon, as a fraction of full. */
  flicker: 0.07,
} as const;

/** Slots the repeated cabinets must leave alone: the props, and the second slot of the air hockey table. */
export const RESERVED_SLOTS: readonly { readonly side: number; readonly slot: number }[] = [
  ROOM_CONFIG.props.pinball,
  ROOM_CONFIG.props.vending,
  ROOM_CONFIG.props.racer,
  ROOM_CONFIG.props.airHockey,
  { side: 1, slot: 7 },
];

/** Colours of the painted side art and screens of the repeated cabinets, cycled along the rows. */
export const CABINET_TINTS: readonly string[] = [
  '#FF2A6D', '#3B49DF', '#05FFA1', '#FFC700', '#8A3BFF', '#18E0E0', '#FF7A1A', '#CC004B', '#5C6BFF',
];
