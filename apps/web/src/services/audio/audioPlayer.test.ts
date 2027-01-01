// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createAudioPlayer } from './audioPlayer';
import { AUDIO_CONFIG } from './config';
import { makeHarness, settle } from './fakeAudio';
import type { Harness } from './fakeAudio';
import type { AudioPlayer } from './types';

let player: AudioPlayer | null = null;

/**
 * Creates a player on a fake browser and remembers it for cleanup.
 * @param harness - The fake browser.
 * @returns The player.
 */
function make(harness: Harness): AudioPlayer {
  player = createAudioPlayer(harness.deps);
  return player;
}

/**
 * Simulates the first tap.
 * @returns Nothing.
 */
function tap(): void {
  document.dispatchEvent(new Event('pointerdown'));
}

/**
 * Counts the sources that started.
 * @param harness - The fake browser.
 * @returns The number started.
 */
function started(harness: Harness): number {
  return harness.context.sources.filter((s) => s.started).length;
}

describe('audio player', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    player?.dispose();
    player = null;
    vi.useRealTimers();
  });

  it('makes no sound and fetches nothing before the first gesture', async () => {
    const h = makeHarness();
    const p = make(h);
    p.play('ui_tap');
    p.playMusic('music_menu');
    await settle();
    expect(p.isUnlocked()).toBe(false);
    expect(h.fetched).toEqual([]);
    expect(h.context.sources).toHaveLength(0);
  });

  it('unlocks and resumes the context inside the first gesture only, then preloads the small sounds', async () => {
    const h = makeHarness();
    const p = make(h);
    tap();
    expect(p.isUnlocked()).toBe(true);
    expect(h.context.resumeCalls).toBe(1);
    tap();
    document.dispatchEvent(new Event('keydown'));
    expect(h.context.resumeCalls).toBe(1);
    await settle();
    expect(h.fetched).toContain('/sounds/ui_tap.wav');
    expect(h.fetched).toContain('/sounds/convert.wav');
    expect(h.fetched).not.toContain('/sounds/music_menu.wav');
  });

  it('plays one-shots that overlap, each with its own pitch variation', async () => {
    const h = makeHarness();
    const p = make(h);
    tap();
    await settle();
    p.play('ui_tap', { detune: true });
    p.play('ui_tap', { detune: true, volume: 0.5 });
    await settle();
    const sources = h.context.sources.filter((s) => s.started);
    expect(sources).toHaveLength(2);
    // random() is 1, so the spread is at its maximum.
    expect(sources[0]?.detune.value).toBe(AUDIO_CONFIG.detuneCents);
    p.play('convert', { cents: 300 });
    await settle();
    expect(h.context.sources.filter((s) => s.started).at(-1)?.detune.value).toBe(300);
  });

  it('delays a cue by delayMs', async () => {
    const h = makeHarness();
    const p = make(h);
    tap();
    await settle();
    p.play('pass_turn', { delayMs: 300 });
    await settle();
    expect(started(h)).toBe(0);
    vi.advanceTimersByTime(300);
    await settle();
    expect(started(h)).toBe(1);
  });

  it('loads music on demand, loops it and crossfades to the next track', async () => {
    const h = makeHarness();
    const p = make(h);
    tap();
    p.playMusic('music_menu');
    await settle();
    const first = h.context.sources.find((s) => s.loop);
    expect(first?.started).toBe(true);
    p.playMusic('music_menu');
    await settle();
    expect(h.context.sources.filter((s) => s.loop)).toHaveLength(1);
    p.playMusic('music_game');
    await settle();
    const loops = h.context.sources.filter((s) => s.loop);
    expect(loops).toHaveLength(2);
    expect(first?.stopped).toBe(true);
    expect(first?.stopAt).toBeCloseTo(AUDIO_CONFIG.crossfadeMs / 1000 + 0.05);
    expect(h.fetched).toContain('/sounds/music_game.wav');
  });

  it('remembers music asked for before the first tap and starts it on unlock', async () => {
    const h = makeHarness();
    const p = make(h);
    p.playMusic('music_menu');
    tap();
    await settle();
    expect(h.context.sources.some((s) => s.loop && s.started)).toBe(true);
  });

  it('stops the music with null', async () => {
    const h = makeHarness();
    const p = make(h);
    tap();
    p.playMusic('music_menu');
    await settle();
    p.playMusic(null);
    expect(h.context.sources.find((s) => s.loop)?.stopped).toBe(true);
  });

  it('ignores a track that is no longer wanted when it finishes loading', async () => {
    const h = makeHarness();
    const p = make(h);
    tap();
    p.playMusic('music_menu');
    p.playMusic('music_game');
    await settle();
    expect(h.context.sources.filter((s) => s.loop && s.started)).toHaveLength(1);
  });

  it('mutes at once: effects stop, music fades, the clock pauses; unmuting resumes the current track', async () => {
    const h = makeHarness();
    const p = make(h);
    tap();
    p.playMusic('music_menu');
    await settle();
    p.play('move_jump');
    await settle();
    const effect = h.context.sources.find((s) => s.started && !s.loop);
    p.setMuted(true);
    expect(effect?.stopped).toBe(true);
    const master = h.context.gains[0];
    expect(master?.gain.ramps.at(-1)?.value).toBe(0);
    p.play('ui_tap');
    await settle();
    expect(h.context.sources.filter((s) => s.started && !s.loop)).toHaveLength(1);
    vi.advanceTimersByTime(AUDIO_CONFIG.muteFadeMs + 50);
    expect(h.context.suspendCalls).toBe(1);

    const resumes = h.context.resumeCalls;
    p.setMuted(false);
    expect(h.context.resumeCalls).toBe(resumes + 1);
    expect(master?.gain.ramps.at(-1)?.value).toBe(1);
    // The same track is still playing: it is not restarted.
    await settle();
    expect(h.context.sources.filter((s) => s.loop)).toHaveLength(1);
    p.play('ui_tap');
    await settle();
    expect(h.context.sources.filter((s) => s.started && !s.loop)).toHaveLength(2);
  });

  it('starts the wanted track on unmute when it changed while muted', async () => {
    const h = makeHarness();
    const p = make(h);
    tap();
    p.setMuted(true);
    p.playMusic('music_game');
    await settle();
    expect(h.context.sources.some((s) => s.loop)).toBe(false);
    p.setMuted(false);
    await settle();
    expect(h.context.sources.some((s) => s.loop && s.started)).toBe(true);
  });

  it('ducks the music under a jingle and restores it', async () => {
    const h = makeHarness();
    const p = make(h);
    tap();
    await settle();
    p.play('win');
    await settle();
    const musicBus = h.context.gains[2];
    expect(musicBus?.gain.ramps.at(-1)?.value).toBeCloseTo(AUDIO_CONFIG.musicGain * AUDIO_CONFIG.duckLevel);
    vi.advanceTimersByTime(1000 + AUDIO_CONFIG.duckTailMs + 10);
    expect(musicBus?.gain.ramps.at(-1)?.value).toBeCloseTo(AUDIO_CONFIG.musicGain);
  });

  it('ducks on request', async () => {
    const h = makeHarness();
    const p = make(h);
    tap();
    p.duck(400);
    const musicBus = h.context.gains[2];
    expect(musicBus?.gain.ramps.at(-1)?.value).toBeCloseTo(AUDIO_CONFIG.musicGain * AUDIO_CONFIG.duckLevel);
    vi.advanceTimersByTime(400);
    expect(musicBus?.gain.ramps.at(-1)?.value).toBeCloseTo(AUDIO_CONFIG.musicGain);
  });

  it('pauses while the tab is hidden and resumes when it is shown', async () => {
    const h = makeHarness();
    const p = make(h);
    tap();
    p.playMusic('music_menu');
    await settle();
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
    document.dispatchEvent(new Event('visibilitychange'));
    expect(h.context.state).toBe('suspended');
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => false });
    document.dispatchEvent(new Event('visibilitychange'));
    expect(h.context.state).toBe('running');
  });

  it('keeps using the one context and the decoded sounds (cached)', async () => {
    const h = makeHarness();
    const p = make(h);
    tap();
    await settle();
    p.play('ui_tap');
    p.play('ui_tap');
    await settle();
    expect(h.fetched.filter((u) => u === '/sounds/ui_tap.wav')).toHaveLength(1);
  });

  describe('failures never throw', () => {
    it('no AudioContext: stays silent and logs once', async () => {
      const h = makeHarness({ noContext: true });
      const p = make(h);
      expect(() => {
        tap();
        p.play('ui_tap');
        p.playMusic('music_menu');
        p.setMuted(true);
        p.setMuted(false);
        p.duck(100);
      }).not.toThrow();
      await settle();
      expect(h.warnings).toHaveLength(1);
      expect(h.fetched).toEqual([]);
    });

    it('a missing file is logged once and skipped', async () => {
      const h = makeHarness();
      h.missing.add('/sounds/pass_turn.wav');
      const p = make(h);
      tap();
      await settle();
      p.play('pass_turn');
      p.play('pass_turn');
      await settle();
      expect(h.warnings.filter((w) => w.includes('pass_turn'))).toHaveLength(1);
      expect(started(h)).toBe(0);
    });

    it('a decode error is logged and skipped', async () => {
      const h = makeHarness();
      h.context.failDecode = true;
      const p = make(h);
      tap();
      p.playMusic('music_menu');
      p.play('ui_tap');
      await settle();
      expect(h.warnings.length).toBeGreaterThan(0);
      expect(started(h)).toBe(0);
    });

    it('a missing manifest falls back to <id>.wav', async () => {
      const h = makeHarness();
      h.missing.add('/sounds/manifest.json');
      const p = make(h);
      tap();
      await settle();
      p.play('wall_appear');
      await settle();
      expect(h.fetched).toContain('/sounds/wall_appear.wav');
      expect(started(h)).toBe(1);
    });
  });

  it('dispose stops everything and closes the context', async () => {
    const h = makeHarness();
    const p = make(h);
    tap();
    p.playMusic('music_menu');
    await settle();
    p.dispose();
    expect(h.context.closed).toBe(true);
    p.play('ui_tap');
    await settle();
    expect(started(h)).toBe(1);
  });
});
