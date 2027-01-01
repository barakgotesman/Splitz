import { AUDIO_CONFIG } from './config';
import { fileFor, parseManifest } from './manifest';
import type {
  AudioPlayer,
  BufferLike,
  ContextLike,
  GainLike,
  MusicId,
  PlayOptions,
  SfxId,
  SoundCue,
  SourceLike,
} from './types';

/** The part of a `fetch` response the player reads. */
export interface ResponseLike {
  readonly ok: boolean;
  readonly status: number;
  readonly json: () => Promise<unknown>;
  readonly arrayBuffer: () => Promise<ArrayBuffer>;
}

/** Everything the player needs from the browser, injectable so tests can fake it. */
export interface PlayerDeps {
  /** Creates the one shared audio context, or null when the browser has none. */
  readonly createContext: () => ContextLike | null;
  /** Fetches a URL. */
  readonly fetchFn: (url: string) => Promise<ResponseLike>;
  /** The document: gesture and visibility events come from here. */
  readonly doc: Document;
  /** Random number in [0, 1), for pitch variation. */
  readonly random: () => number;
  /** Reports a problem (once per cause). */
  readonly warn: (message: string) => void;
}

/** A music track that is playing (or fading). */
interface Track {
  readonly id: MusicId;
  readonly source: SourceLike;
  readonly gain: GainLike;
}

/** Events that count as the first user gesture. Capture phase, so it runs before any handler. */
const GESTURE_EVENTS = ['pointerdown', 'touchstart', 'keydown', 'click'] as const;

/**
 * Creates the default browser dependencies.
 * @returns The dependencies (a real `AudioContext`, `fetch`, `document`).
 */
export function browserDeps(): PlayerDeps {
  return {
    createContext: () => {
      const Ctor: typeof AudioContext | undefined =
        typeof AudioContext === 'undefined' ? (globalThis as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext : AudioContext;
      return Ctor ? new Ctor() : null;
    },
    fetchFn: (url) => fetch(url),
    doc: document,
    random: Math.random,
    warn: (message) => console.warn(`[audio] ${message}`),
  };
}

/**
 * Builds the audio player: one shared WebAudio context, lazy cached loading of sounds, one-shots
 * with overlap and pitch variation, looping music with crossfade, ducking, mute and pause while the
 * tab is hidden. It never throws into the UI: anything that fails is logged once and ignored.
 * Nothing makes sound before the first user gesture, which also unlocks the context (iOS Safari
 * needs that inside the gesture).
 * @param overrides - Dependencies to replace (tests).
 * @returns The player.
 */
export function createAudioPlayer(overrides: Partial<PlayerDeps> = {}): AudioPlayer {
  const deps: PlayerDeps = { ...browserDeps(), ...overrides };
  const { doc } = deps;

  let ctx: ContextLike | null = null;
  let master: GainLike | null = null;
  let sfxBus: GainLike | null = null;
  let musicBus: GainLike | null = null;
  let unlocked = false;
  let disposed = false;
  let muted = false;
  let hidden = doc.hidden;
  let wanted: MusicId | null = null;
  let musicSeq = 0;
  let current: Track | null = null;
  let manifest: Promise<ReadonlyMap<string, string>> | null = null;
  let suspendTimer: ReturnType<typeof setTimeout> | null = null;
  let duckTimer: ReturnType<typeof setTimeout> | null = null;
  const buffers = new Map<string, Promise<BufferLike | null>>();
  const active = new Set<SourceLike>();
  const delayed = new Set<ReturnType<typeof setTimeout>>();
  const warned = new Set<string>();

  /**
   * Logs a problem once per key.
   * @param key - What went wrong (also the dedupe key).
   * @returns Nothing.
   */
  function warnOnce(key: string): void {
    if (warned.has(key)) return;
    warned.add(key);
    deps.warn(key);
  }

  /**
   * Loads the manifest once; a failure gives an empty map.
   * @returns The map from id to file.
   */
  function loadManifest(): Promise<ReadonlyMap<string, string>> {
    manifest ??= deps
      .fetchFn(AUDIO_CONFIG.baseUrl + AUDIO_CONFIG.manifestFile)
      .then((response) => (response.ok ? response.json() : Promise.reject(new Error(`HTTP ${response.status}`))))
      .then(parseManifest)
      .catch(() => {
        warnOnce('sound manifest unavailable, using default file names');
        return new Map<string, string>();
      });
    return manifest;
  }

  /**
   * Fetches and decodes a sound, cached by id. Resolves to null when it cannot be loaded.
   * @param id - The sound id.
   * @returns The decoded buffer, or null.
   */
  function load(id: string): Promise<BufferLike | null> {
    const cached = buffers.get(id);
    if (cached) return cached;
    const context = ctx;
    const pending = (async (): Promise<BufferLike | null> => {
      if (!context) return null;
      try {
        const files = await loadManifest();
        const response = await deps.fetchFn(AUDIO_CONFIG.baseUrl + fileFor(files, id));
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        return await context.decodeAudioData(await response.arrayBuffer());
      } catch {
        warnOnce(`could not load sound "${id}"`);
        return null;
      }
    })();
    buffers.set(id, pending);
    return pending;
  }

  /**
   * Suspends or resumes the context to match mute and tab visibility.
   * @returns Nothing.
   */
  function syncRun(): void {
    if (!ctx || disposed) return;
    if (suspendTimer !== null) clearTimeout(suspendTimer);
    suspendTimer = null;
    const context = ctx;
    if (!muted && !hidden) {
      if (context.state !== 'running') void context.resume().catch(() => warnOnce('audio context could not resume'));
    } else if (hidden) {
      void context.suspend().catch(() => undefined);
    } else {
      // Muted: let the music fade out first, then stop the clock.
      suspendTimer = setTimeout(() => {
        suspendTimer = null;
        if (muted) void context.suspend().catch(() => undefined);
      }, AUDIO_CONFIG.muteFadeMs + 20);
    }
  }

  /**
   * Ramps a gain to a value.
   * @param node - The gain node.
   * @param value - Target gain.
   * @param ms - Ramp length.
   * @returns Nothing.
   */
  function ramp(node: GainLike, value: number, ms: number): void {
    const now = ctx?.currentTime ?? 0;
    node.gain.cancelScheduledValues(now);
    node.gain.setValueAtTime(node.gain.value, now);
    node.gain.linearRampToValueAtTime(value, now + ms / 1000);
  }

  /**
   * Fades out a music track and stops it.
   * @param track - The track to retire.
   * @returns Nothing.
   */
  function retire(track: Track): void {
    ramp(track.gain, 0, AUDIO_CONFIG.crossfadeMs);
    const end = (ctx?.currentTime ?? 0) + AUDIO_CONFIG.crossfadeMs / 1000 + 0.05;
    try {
      track.source.stop(end);
    } catch {
      // Already stopped.
    }
    track.source.onended = () => track.gain.disconnect();
  }

  /**
   * Starts a decoded track looping, fading in while the previous one fades out.
   * @param id - Track id.
   * @param buffer - Its audio.
   * @returns Nothing.
   */
  function startTrack(id: MusicId, buffer: BufferLike): void {
    if (!ctx || !musicBus) return;
    const gain = ctx.createGain();
    gain.gain.value = 0;
    gain.connect(musicBus);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    source.connect(gain);
    source.start();
    const previous = current;
    current = { id, source, gain };
    ramp(gain, 1, AUDIO_CONFIG.crossfadeMs);
    if (previous) retire(previous);
  }

  /**
   * Makes the playing music match the wanted track. Does nothing before unlock or while muted
   * (unmuting calls it again).
   * @returns Nothing.
   */
  function applyMusic(): void {
    if (!ctx || !unlocked || disposed || muted) return;
    const track = wanted;
    musicSeq += 1;
    const seq = musicSeq;
    if (track === null) {
      if (current) retire(current);
      current = null;
      return;
    }
    if (current?.id === track) return;
    void load(track).then((buffer) => {
      // A newer request (another track, mute, stop) makes this result stale.
      if (!buffer || seq !== musicSeq || disposed || muted) return;
      startTrack(track, buffer);
    });
  }

  /**
   * Lowers the music for a while, then brings it back.
   * @param ms - How long to stay low.
   * @returns Nothing.
   */
  function duck(ms: number): void {
    if (!ctx || !musicBus || muted || !unlocked) return;
    if (duckTimer !== null) clearTimeout(duckTimer);
    const bus = musicBus;
    ramp(bus, AUDIO_CONFIG.musicGain * AUDIO_CONFIG.duckLevel, AUDIO_CONFIG.duckAttackMs);
    duckTimer = setTimeout(() => {
      duckTimer = null;
      ramp(bus, AUDIO_CONFIG.musicGain, AUDIO_CONFIG.duckReleaseMs);
    }, ms);
  }

  /**
   * Plays one decoded effect now.
   * @param id - Sound id.
   * @param buffer - Its audio.
   * @param options - Volume and pitch.
   * @returns Nothing.
   */
  function fire(id: SfxId, buffer: BufferLike, options: PlayOptions): void {
    if (!ctx || !sfxBus || muted || disposed) return;
    const source = ctx.createBufferSource();
    const level = ctx.createGain();
    level.gain.value = options.volume ?? 1;
    source.buffer = buffer;
    const spread = options.detune ? (deps.random() * 2 - 1) * AUDIO_CONFIG.detuneCents : 0;
    source.detune.value = spread + (options.cents ?? 0);
    source.connect(level);
    level.connect(sfxBus);
    source.onended = () => {
      active.delete(source);
      level.disconnect();
    };
    active.add(source);
    source.start();
    if ((AUDIO_CONFIG.jingles as readonly string[]).includes(id)) duck(buffer.duration * 1000 + AUDIO_CONFIG.duckTailMs);
  }

  /**
   * Plays a one-shot effect.
   * @param id - Sound id.
   * @param options - Volume, pitch and delay.
   * @returns Nothing.
   */
  function play(id: SfxId, options: PlayOptions = {}): void {
    if (!unlocked || !ctx || muted || disposed) return;
    if (options.delayMs && options.delayMs > 0) {
      const timer = setTimeout(() => {
        delayed.delete(timer);
        play(id, { ...options, delayMs: 0 });
      }, options.delayMs);
      delayed.add(timer);
      return;
    }
    void load(id).then((buffer) => {
      if (buffer) fire(id, buffer, options);
    });
  }

  /**
   * Stops every effect that is playing or waiting.
   * @returns Nothing.
   */
  function stopEffects(): void {
    delayed.forEach((timer) => clearTimeout(timer));
    delayed.clear();
    active.forEach((source) => {
      try {
        source.stop();
      } catch {
        // Already stopped.
      }
    });
    active.clear();
  }

  /**
   * First gesture: creates the context, resumes it inside the gesture, preloads the small sounds
   * and starts the music that was asked for earlier.
   * @returns Nothing.
   */
  function unlock(): void {
    if (unlocked || disposed) return;
    unlocked = true;
    GESTURE_EVENTS.forEach((type) => doc.removeEventListener(type, unlock, true));
    try {
      ctx = deps.createContext();
    } catch {
      ctx = null;
    }
    if (!ctx) {
      warnOnce('WebAudio is not available, sound is off');
      return;
    }
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 1;
    master.connect(ctx.destination);
    sfxBus = ctx.createGain();
    sfxBus.gain.value = AUDIO_CONFIG.sfxGain;
    sfxBus.connect(master);
    musicBus = ctx.createGain();
    musicBus.gain.value = AUDIO_CONFIG.musicGain;
    musicBus.connect(master);
    void ctx.resume().catch(() => warnOnce('audio context could not start'));
    for (const id of AUDIO_CONFIG.preload) void load(id);
    syncRun();
    applyMusic();
  }

  /**
   * Pauses audio while the tab is hidden and resumes it when it is shown again.
   * @returns Nothing.
   */
  function onVisibility(): void {
    hidden = doc.hidden;
    syncRun();
  }

  GESTURE_EVENTS.forEach((type) => doc.addEventListener(type, unlock, true));
  doc.addEventListener('visibilitychange', onVisibility);

  return {
    play,
    playCues: (cues: readonly SoundCue[]) => {
      for (const { id, ...options } of cues) play(id, options);
    },
    playMusic: (track) => {
      wanted = track;
      applyMusic();
    },
    duck,
    setMuted: (next) => {
      if (next === muted || disposed) return;
      muted = next;
      if (master) {
        if (next) {
          stopEffects();
          musicSeq += 1;
          ramp(master, 0, AUDIO_CONFIG.muteFadeMs);
        } else {
          ramp(master, 1, 40);
        }
      }
      syncRun();
      applyMusic();
    },
    isUnlocked: () => unlocked,
    dispose: () => {
      if (disposed) return;
      disposed = true;
      GESTURE_EVENTS.forEach((type) => doc.removeEventListener(type, unlock, true));
      doc.removeEventListener('visibilitychange', onVisibility);
      if (suspendTimer !== null) clearTimeout(suspendTimer);
      if (duckTimer !== null) clearTimeout(duckTimer);
      stopEffects();
      if (current) {
        try {
          current.source.stop();
        } catch {
          // Already stopped.
        }
      }
      current = null;
      void ctx?.close().catch(() => undefined);
    },
  };
}
