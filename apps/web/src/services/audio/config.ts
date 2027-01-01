/** Every tunable of the audio player, defined once. */
export const AUDIO_CONFIG = {
  /** Loudness of the music bus, as a fraction of full scale. */
  musicGain: 0.35,
  /** Loudness of the effects bus, as a fraction of full scale. */
  sfxGain: 0.8,
  /** Length of the crossfade between two music tracks. */
  crossfadeMs: 600,
  /** How long music takes to fade out when sound is muted. */
  muteFadeMs: 150,
  /** While a jingle plays the music drops to this fraction of its level. */
  duckLevel: 0.25,
  /** How quickly the music drops when ducking starts. */
  duckAttackMs: 80,
  /** How quickly the music comes back after a duck. */
  duckReleaseMs: 500,
  /** Extra time the music stays ducked after a jingle has ended. */
  duckTailMs: 200,
  /** Default random pitch spread (in cents, plus or minus) for sounds played with `detune: true`. */
  detuneCents: 90,
  /** Where the sounds and their manifest are served from. */
  baseUrl: '/sounds/',
  /** The manifest file name inside `baseUrl`. */
  manifestFile: 'manifest.json',
  /** Small UI sounds fetched right after the first tap so the first button press is not late. */
  preload: ['ui_tap', 'ui_back', 'ui_toggle', 'piece_select', 'move_split', 'move_jump', 'convert', 'invalid', 'your_turn', 'match_start', 'win', 'lose', 'draw'],
  /** Sounds that duck the music while they play. */
  jingles: ['win', 'lose', 'draw', 'match_start'],
} as const;
