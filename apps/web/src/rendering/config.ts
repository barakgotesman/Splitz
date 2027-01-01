/** Tunables of the board renderer. Colors come from the Stitch design system tokens. */
export const RENDER_CONFIG = {
  /** Gap between squares, as a fraction of a square (about 4px on a 390px screen). */
  gap: 0.085,
  /** Thin border of an ordinary square, as a fraction of a square. */
  borderThin: 0.03,
  /** Thick border of a highlighted square. */
  borderThick: 0.07,
  /** Maximum device pixel ratio; above this the extra sharpness is not worth the fill cost. */
  maxPixelRatio: 2,
  /** How long a newly placed or converted blob takes to pop in, in milliseconds. */
  popMs: 220,
  /** Scale a blob starts its pop at. */
  popFrom: 0.35,
  /** Period of the pulse on Shifting Floor marks, in milliseconds. */
  pulseMs: 1100,
  /** Size of a blob sprite relative to its square. */
  spriteScale: 0.8,
  /** Opacity of the ghost of a pending Secret Moves choice. */
  ghostOpacity: 0.55,
  colors: {
    board: '#EDE6FA',
    floor: '#FFFFFF',
    floorBorder: '#B8AED4',
    wall: '#D7CCEC',
    wallBorder: '#3D3659',
    wallInner: '#FFFFFF',
    fog: '#4D4666',
    fogBorder: '#3D3659',
    fogGlyph: '#B8AED4',
    selected: '#D9F7EA',
    selectedBorder: '#007A4D',
    split: '#D9F7EA',
    splitBorder: '#007A4D',
    jump: '#E3DAF2',
    jumpBorder: '#7A5800',
    target: '#FFF3C4',
    targetBorder: '#7A5800',
    collapse: '#FFDAD8',
    collapseBorder: '#BA0027',
    open: '#D9F7EA',
    openBorder: '#007A4D',
    spared: '#D9F7EA',
    sparedBorder: '#007A4D',
    collision: '#FFDAD8',
    collisionBorder: '#BA0027',
    cursor: '#3B49DF',
    ink: '#3D3659',
    dotFill: '#007A4D',
    diamondFill: '#7A5800',
    shield: '#3B49DF',
  },
} as const;
