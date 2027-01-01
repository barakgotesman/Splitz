import type { PlayerDeps, ResponseLike } from './audioPlayer';
import type { BufferLike, ContextLike, GainLike, ParamLike, SourceLike } from './types';

/** A recording audio parameter. */
export class FakeParam implements ParamLike {
  value = 0;
  readonly ramps: { value: number; time: number }[] = [];

  /**
   * Forgets scheduled changes.
   * @returns Nothing.
   */
  cancelScheduledValues(): void {
    this.ramps.length = 0;
  }

  /**
   * Sets the value at once.
   * @param value - New value.
   * @returns Nothing.
   */
  setValueAtTime(value: number): void {
    this.value = value;
  }

  /**
   * Records a ramp and jumps to its target (the fake has no clock).
   * @param value - Target.
   * @param time - Time of the target.
   * @returns Nothing.
   */
  linearRampToValueAtTime(value: number, time: number): void {
    this.ramps.push({ value, time });
    this.value = value;
  }
}

/** A recording gain node. */
export class FakeGain implements GainLike {
  readonly gain = new FakeParam();
  disconnected = false;

  /**
   * Accepts a connection.
   * @returns Nothing.
   */
  connect(): void {}

  /**
   * Records a disconnect.
   * @returns Nothing.
   */
  disconnect(): void {
    this.disconnected = true;
  }
}

/** A recording buffer source. */
export class FakeSource implements SourceLike {
  buffer: BufferLike | null = null;
  loop = false;
  readonly detune = new FakeParam();
  onended: ((event: Event) => unknown) | null = null;
  started = false;
  stopped = false;
  stopAt: number | undefined;

  /**
   * Accepts a connection.
   * @returns Nothing.
   */
  connect(): void {}

  /**
   * Accepts a disconnect.
   * @returns Nothing.
   */
  disconnect(): void {}

  /**
   * Records the start.
   * @returns Nothing.
   */
  start(): void {
    this.started = true;
  }

  /**
   * Records the stop.
   * @param when - Stop time, if scheduled.
   * @returns Nothing.
   */
  stop(when?: number): void {
    this.stopped = true;
    this.stopAt = when;
  }
}

/** A fake `AudioContext` that records what the player creates. */
export class FakeContext implements ContextLike {
  state = 'suspended';
  currentTime = 0;
  readonly destination = {};
  readonly sources: FakeSource[] = [];
  readonly gains: FakeGain[] = [];
  resumeCalls = 0;
  suspendCalls = 0;
  closed = false;
  failDecode = false;

  /**
   * Resumes.
   * @returns A resolved promise.
   */
  resume(): Promise<void> {
    this.resumeCalls += 1;
    this.state = 'running';
    return Promise.resolve();
  }

  /**
   * Suspends.
   * @returns A resolved promise.
   */
  suspend(): Promise<void> {
    this.suspendCalls += 1;
    this.state = 'suspended';
    return Promise.resolve();
  }

  /**
   * Closes.
   * @returns A resolved promise.
   */
  close(): Promise<void> {
    this.closed = true;
    return Promise.resolve();
  }

  /**
   * Makes a gain node.
   * @returns The node.
   */
  createGain(): FakeGain {
    const gain = new FakeGain();
    this.gains.push(gain);
    return gain;
  }

  /**
   * Makes a source.
   * @returns The source.
   */
  createBufferSource(): FakeSource {
    const source = new FakeSource();
    this.sources.push(source);
    return source;
  }

  /**
   * "Decodes" a buffer: the fake returns a one second sound, or fails when `failDecode` is set.
   * @returns The buffer.
   */
  decodeAudioData(): Promise<BufferLike> {
    return this.failDecode ? Promise.reject(new Error('bad audio')) : Promise.resolve({ duration: 1 });
  }
}

/** What `makeHarness` returns. */
export interface Harness {
  readonly deps: Partial<PlayerDeps>;
  readonly context: FakeContext;
  /** Every URL fetched, in order. */
  readonly fetched: string[];
  /** Messages the player logged. */
  readonly warnings: string[];
  /** URLs that answer 404. */
  readonly missing: Set<string>;
}

/**
 * Builds the fake browser the audio player tests run against.
 * @param options - Switches for failure paths.
 * @param options.noContext - True for a browser without WebAudio.
 * @returns The dependencies and the recorders.
 */
export function makeHarness(options: { noContext?: boolean } = {}): Harness {
  const context = new FakeContext();
  const fetched: string[] = [];
  const warnings: string[] = [];
  const missing = new Set<string>();
  const deps: Partial<PlayerDeps> = {
    createContext: () => (options.noContext ? null : context),
    fetchFn: (url: string): Promise<ResponseLike> => {
      fetched.push(url);
      const ok = !missing.has(url);
      return Promise.resolve({
        ok,
        status: ok ? 200 : 404,
        json: () => Promise.resolve({ sounds: [{ id: 'ui_tap', file: 'ui_tap.wav' }] }),
        arrayBuffer: () => Promise.resolve(new ArrayBuffer(8)),
      });
    },
    random: () => 1,
    warn: (message: string) => warnings.push(message),
  };
  return { deps, context, fetched, warnings, missing };
}

/**
 * Lets pending promises (fetch, decode, then-callbacks) finish.
 * @returns A promise that resolves after a few microtask turns.
 */
export async function settle(): Promise<void> {
  for (let i = 0; i < 12; i += 1) await Promise.resolve();
}
