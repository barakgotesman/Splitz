/** Ids of every music track the app can play (see `public/sounds/manifest.json`). */
export type MusicId = 'music_menu' | 'music_game';

/** Ids of the effects the app plays (see `public/sounds/manifest.json`). */
export type SfxId =
  | 'ui_tap'
  | 'ui_back'
  | 'ui_toggle'
  | 'piece_select'
  | 'move_split'
  | 'move_jump'
  | 'convert'
  | 'invalid'
  | 'your_turn'
  | 'pass_turn'
  | 'wall_appear'
  | 'floor_warning'
  | 'floor_shift'
  | 'card_shield'
  | 'card_block'
  | 'card_double'
  | 'secret_reveal'
  | 'fog_roll'
  | 'emote_pop'
  | 'match_start'
  | 'countdown_tick'
  | 'win'
  | 'lose'
  | 'draw';

/** Options of a one-shot. */
export interface PlayOptions {
  /** Gain multiplier on top of the effects bus (default 1). */
  readonly volume?: number;
  /** True for a small random pitch change, so repeated sounds do not sound mechanical. */
  readonly detune?: boolean;
  /** A fixed pitch change in cents, added to any random detune. */
  readonly cents?: number;
  /** Waits this long before playing. */
  readonly delayMs?: number;
}

/** One sound to play, as produced by the pure mapping from state changes to sounds. */
export interface SoundCue extends PlayOptions {
  readonly id: SfxId;
}

/** What screens and controllers may ask of the audio player. */
export interface SoundPlayer {
  /** Plays a one-shot effect; does nothing before the first tap or while muted. */
  readonly play: (id: SfxId, options?: PlayOptions) => void;
  /** Plays every cue of a list. */
  readonly playCues: (cues: readonly SoundCue[]) => void;
}

/** The complete audio player. */
export interface AudioPlayer extends SoundPlayer {
  /** Switches the music (crossfade); null stops it. Remembered until the first tap. */
  readonly playMusic: (track: MusicId | null) => void;
  /** Lowers the music for `ms`, then brings it back. */
  readonly duck: (ms: number) => void;
  /** Mutes or unmutes everything. */
  readonly setMuted: (muted: boolean) => void;
  /** True once the first user gesture has unlocked the audio. */
  readonly isUnlocked: () => boolean;
  /** Stops everything, removes listeners and closes the context. */
  readonly dispose: () => void;
}

/** The small part of an AudioParam the player uses. */
export interface ParamLike {
  value: number;
  cancelScheduledValues: (time: number) => unknown;
  setValueAtTime: (value: number, time: number) => unknown;
  linearRampToValueAtTime: (value: number, time: number) => unknown;
}

/** The context's output. */
export type DestinationLike = object;

/** The small part of an AudioNode the player uses. */
export interface NodeLike {
  // Method syntax on purpose: its parameters are bivariant, so the real `AudioNode` fits.
  connect(target: object): unknown;
  disconnect(): unknown;
}

/** A gain node. */
export interface GainLike extends NodeLike {
  readonly gain: ParamLike;
}

/** A decoded sound. */
export interface BufferLike {
  readonly duration: number;
}

/** A playing (or about to play) sound. */
export interface SourceLike extends NodeLike {
  buffer: BufferLike | null;
  loop: boolean;
  readonly detune: ParamLike;
  onended: ((event: Event) => unknown) | null;
  start: (when?: number) => void;
  stop: (when?: number) => void;
}

/** The small part of `AudioContext` the player uses, so tests can fake it. */
export interface ContextLike {
  readonly currentTime: number;
  readonly state: string;
  readonly destination: DestinationLike;
  resume: () => Promise<void>;
  suspend: () => Promise<void>;
  close: () => Promise<void>;
  createGain: () => GainLike;
  createBufferSource: () => SourceLike;
  decodeAudioData: (data: ArrayBuffer) => Promise<BufferLike>;
}
