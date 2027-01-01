/** Tunables of the 3D main menu: timings, camera and what the boot sequence preloads. */
export const MENU3D_CONFIG = {
  /** Length of the fly-in from the doorway to the screen, in milliseconds. */
  flightMs: 2300,
  /** How long the CRT shows INSERT COIN alone before the loading bar appears. */
  insertCoinMs: 650,
  /** The boot never finishes sooner than this, so it feels like a machine starting up. */
  minBootMs: 1200,
  /** How long the READY flash is held before the real screen fades in. */
  readyHoldMs: 220,
  /** Length of the cross-fade from the CRT to the real DOM screen. */
  crossFadeMs: 480,
  /** The screen switching off when the player comes back (the CRT collapsing to a line). */
  powerOffMs: 460,
  /** The camera pulling back from the screen to the doorway on the way back. */
  returnMs: 1500,
  camera: {
    /** Field of view at the doorway, in degrees. */
    idleFov: 50,
    /** Field of view when the screen fills the viewport: narrow, like zooming in on a monitor. */
    endFov: 24,
    /** Eye height in the doorway. */
    eyeHeight: 1.55,
    /** Height of the point the idle camera looks at, above the hero cabinet's feet. */
    idleLookAtY: 1.35,
    /** Vertical room (world units) that the hero cabinet and some floor should fit in at idle. */
    idleFitHeight: 3.6,
    /** Horizontal room (world units) that must be visible at idle, so a tall phone still shows the whole cabinet. */
    idleFitWidth: 2.3,
    /** Closest the idle camera may stand to the hero cabinet: far enough to see both rows of cabinets and the aisle. */
    idleMinDistance: 7.4,
    /** How far the flight path bows upwards, so it swoops in rather than slides. */
    flightLift: 0.28,
    /** How far the flight path bows sideways. */
    flightSwing: 0.3,
  },
  /** Sounds fetched while the bar fills: the ones the next screen is likely to play. */
  preloadSounds: ['ui_tap', 'ui_back', 'ui_toggle', 'match_start', 'your_turn'] as readonly string[],
  /** Master volume of the positional room mix. */
  mixVolume: 0.8,
  /** Loudness of each machine's attract-mode loop at one metre (it falls off with distance). */
  machineLoopGain: 0.2,
  /** Volume of one-shot effects. */
  sfxVolume: 0.8,
  /**
   * The room's sound level while a destination screen is open, and how long the fade takes in seconds.
   * It is fully silent: the screen plays the menu theme, and the room's ambience must never overlap it.
   */
  duck: { level: 0, seconds: 0.5 },
  /** Looking around with a finger or mouse. */
  look: {
    /** How far the camera may turn to either side, in radians (about 41 degrees). */
    maxYaw: 0.72,
    /** How quickly a release fling slows down, in milliseconds (bigger is floatier). */
    inertiaTauMs: 240,
    /** A fling slower than this (radians per millisecond) stops. */
    minVelocity: 0.00004,
    /** How quickly the camera turns to face a focused machine, in milliseconds. */
    glideTauMs: 150,
    /** How much of the release speed turns into a fling. */
    flingGain: 0.9,
  },
} as const;
