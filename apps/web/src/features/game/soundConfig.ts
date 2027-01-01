/** Timings and levels of the game's sound cues, defined once. */
export const SOUND_CUE_CONFIG = {
  /** Converting this many pieces or more gets a louder second layer. */
  bigConversion: 3,
  /** Volume of the convert sound for a big conversion. */
  bigConvertVolume: 1,
  /** Pitch of the second convert layer and of "destination chosen", in cents. */
  layerCents: 300,
  /** The convert sound starts this long after the move sound. */
  convertLagMs: 110,
  /** The second convert layer starts this long after the first. */
  layerLagMs: 90,
  /** Board sounds wait this long after the Secret Moves reveal sound starts. */
  afterRevealMs: 700,
  /** A collision wall appears this long after the board sounds start. */
  wallLagMs: 200,
  /** A wall made by the Block card follows its card sound after this long. */
  afterCardMs: 250,
  /** The floor warning follows a shift sound after this long when both happen in one turn. */
  afterShiftMs: 450,
  /** "Your turn" starts this long after the last sound of the move before it. */
  yourTurnLagMs: 420,
  /** The Fog mist starts this long after the match start jingle begins. */
  fogLagMs: 500,
  /** The win, lose or draw jingle starts this long after the match ends. */
  outcomeLagMs: 500,
} as const;
