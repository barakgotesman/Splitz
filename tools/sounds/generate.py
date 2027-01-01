#!/usr/bin/env python3
"""Synthesizes every Splitz sound effect and the soundtrack.

No audio is downloaded or sampled: everything is built from oscillators, noise and
envelopes with numpy and written with the standard `wave` module. The random seed is fixed,
so running this twice produces byte-identical files.

Usage:
    python tools/sounds/generate.py [--out apps/web/public/sounds]

Outputs one WAV per sound plus manifest.json, which lists each file with its kind
("sfx" or "music"), whether it loops, and its duration.

Character: bright 1980s arcade. Square and triangle waves, short blips, chip-style drums.
"""

from __future__ import annotations

import argparse
import json
import wave
from pathlib import Path
from typing import Callable

import numpy as np

SEED = 1980
SR = 44100  # sound effects
MUSIC_SR = 22050  # music loops: half rate keeps the files small, and chiptune does not need more
TWO_PI = 2 * np.pi

Array = np.ndarray


# --------------------------------------------------------------------------- building blocks


def midi(note: float) -> float:
    """Converts a MIDI note number to a frequency in Hz."""
    return 440.0 * 2 ** ((note - 69) / 12)


def shape(kind: str, cycles: Array, duty: float = 0.5) -> Array:
    """Evaluates a waveform at the given phase (in cycles)."""
    frac = cycles % 1.0
    if kind == "sine":
        return np.sin(TWO_PI * cycles)
    if kind == "square":
        return np.where(frac < duty, 1.0, -1.0)
    if kind == "triangle":
        return 4 * np.abs(frac - 0.5) - 1
    if kind == "saw":
        return 2 * frac - 1
    raise ValueError(f"unknown waveform {kind}")


def adsr(n: int, sr: int, a: float = 0.005, d: float = 0.05, s: float = 0.7, r: float = 0.05) -> Array:
    """Builds an attack/decay/sustain/release envelope of n samples."""
    env = np.ones(n)
    a_n = min(int(a * sr), n)
    d_n = min(int(d * sr), n - a_n)
    r_n = min(int(r * sr), n)
    if a_n:
        env[:a_n] = np.linspace(0, 1, a_n, endpoint=False)
    if d_n:
        env[a_n : a_n + d_n] = np.linspace(1, s, d_n)
    env[a_n + d_n :] = s
    if r_n:
        env[n - r_n :] *= np.linspace(1, 0, r_n)
    return env


def tone(kind: str, freq: float | Array, dur: float, sr: int, vol: float = 1.0, duty: float = 0.5, **env: float) -> Array:
    """One note: a waveform at a fixed or per-sample frequency, shaped by an envelope."""
    n = int(dur * sr)
    f = np.broadcast_to(np.asarray(freq, dtype=float), (n,))
    return vol * shape(kind, np.cumsum(f) / sr, duty) * adsr(n, sr, **env)


def sweep(kind: str, f0: float, f1: float, dur: float, sr: int, vol: float = 1.0, **env: float) -> Array:
    """A note whose pitch glides exponentially from f0 to f1."""
    n = int(dur * sr)
    return tone(kind, np.geomspace(f0, f1, n), dur, sr, vol, **env)


def blip(kind: str, freq: float, dur: float, vol: float = 0.6, sr: int = SR, duty: float = 0.5) -> Array:
    """A short plucked note that decays to silence."""
    return tone(kind, freq, dur, sr, vol, duty, a=0.001, d=dur * 0.85, s=0.0, r=dur * 0.1)


def noise(rng: np.random.Generator, dur: float, sr: int) -> Array:
    """White noise."""
    return rng.uniform(-1, 1, int(dur * sr))


def lowpass(x: Array, k: int) -> Array:
    """Cheap low-pass filter: a moving average of k samples."""
    return np.convolve(x, np.ones(k) / k, mode="same")


def highpass(x: Array, k: int) -> Array:
    """Cheap high-pass filter: the signal minus its low-passed self."""
    return x - lowpass(x, k)


def canvas(seconds: float, sr: int) -> Array:
    """An empty buffer to mix notes into."""
    return np.zeros(int(round(seconds * sr)))


def put(buf: Array, sig: Array, at: float, sr: int) -> None:
    """Adds a signal into the buffer at a time offset, clipping at the end."""
    i = int(round(at * sr))
    end = min(len(buf), i + len(sig))
    if i < end:
        buf[i:end] += sig[: end - i]


def finish(buf: Array, peak: float = 0.89, fade_ms: float = 3.0, sr: int = SR) -> Array:
    """Normalises to a peak level and fades the edges so nothing clicks."""
    top = float(np.max(np.abs(buf)))
    out = buf * (peak / top) if top > 0 else buf
    f = min(int(fade_ms / 1000 * sr), len(out) // 2)
    if f:
        out[:f] *= np.linspace(0, 1, f)
        out[-f:] *= np.linspace(1, 0, f)
    return out


# --------------------------------------------------------------------------- sound effects

Sfx = Callable[[np.random.Generator], Array]


def ui_tap(rng: np.random.Generator) -> Array:
    """Button press: two quick high blips."""
    b = canvas(0.1, SR)
    put(b, blip("square", 880, 0.04), 0, SR)
    put(b, blip("square", 1320, 0.05), 0.025, SR)
    return b


def ui_back(rng: np.random.Generator) -> Array:
    """Back / cancel: a falling pair."""
    b = canvas(0.16, SR)
    put(b, blip("triangle", 660, 0.07, 0.8), 0, SR)
    put(b, blip("triangle", 440, 0.09, 0.8), 0.06, SR)
    return b


def ui_toggle(rng: np.random.Generator) -> Array:
    """Switch flipped."""
    return blip("square", 1040, 0.05, 0.5)


def piece_select(rng: np.random.Generator) -> Array:
    """Tapping one of your pieces: a tiny click."""
    b = canvas(0.06, SR)
    put(b, blip("square", 1250, 0.03, 0.5, duty=0.25), 0, SR)
    put(b, 0.15 * highpass(noise(rng, 0.01, SR), 6), 0, SR)
    return b


def move_split(rng: np.random.Generator) -> Array:
    """Split: a soft rising pop, like a cell dividing."""
    b = canvas(0.16, SR)
    put(b, sweep("sine", 380, 920, 0.1, SR, 0.9, a=0.003, d=0.08, s=0.0, r=0.02), 0, SR)
    put(b, blip("triangle", 1240, 0.06, 0.4), 0.08, SR)
    return b


def move_jump(rng: np.random.Generator) -> Array:
    """Jump: a fast upward swoosh ending in a small landing thud."""
    b = canvas(0.3, SR)
    whoosh = sweep("saw", 260, 1500, 0.13, SR, 0.35, a=0.005, d=0.1, s=0.0, r=0.02)
    put(b, lowpass(whoosh, 6), 0, SR)
    put(b, sweep("sine", 140, 55, 0.12, SR, 0.9, a=0.002, d=0.1, s=0.0, r=0.02), 0.13, SR)
    return b


def convert(rng: np.random.Generator) -> Array:
    """Enemy pieces flipping: a bright ascending arpeggio."""
    b = canvas(0.34, SR)
    for i, n in enumerate([72, 76, 79, 84]):
        put(b, blip("square", midi(n), 0.09, 0.5, duty=0.25), i * 0.055, SR)
    return b


def invalid(rng: np.random.Generator) -> Array:
    """Illegal tap: two short low buzzes."""
    b = canvas(0.26, SR)
    put(b, tone("square", 110, 0.09, SR, 0.6, a=0.002, d=0.02, s=0.8, r=0.02), 0, SR)
    put(b, tone("square", 104, 0.1, SR, 0.6, a=0.002, d=0.02, s=0.8, r=0.03), 0.12, SR)
    return b


def your_turn(rng: np.random.Generator) -> Array:
    """Your move: a friendly two-note ding."""
    b = canvas(0.55, SR)
    put(b, tone("triangle", midi(88), 0.3, SR, 0.7, a=0.002, d=0.25, s=0.0, r=0.05), 0, SR)
    put(b, tone("triangle", midi(93), 0.4, SR, 0.7, a=0.002, d=0.35, s=0.0, r=0.05), 0.09, SR)
    return b


def pass_turn(rng: np.random.Generator) -> Array:
    """A player had no move and is skipped: three falling notes."""
    b = canvas(0.4, SR)
    for i, n in enumerate([76, 72, 67]):
        put(b, blip("triangle", midi(n), 0.11, 0.7), i * 0.1, SR)
    return b


def wall_appear(rng: np.random.Generator) -> Array:
    """A wall is placed: a stone thud."""
    b = canvas(0.3, SR)
    put(b, sweep("sine", 120, 45, 0.25, SR, 1.0, a=0.002, d=0.22, s=0.0, r=0.02), 0, SR)
    put(b, 0.5 * lowpass(noise(rng, 0.12, SR), 40) * adsr(int(0.12 * SR), SR, a=0.001, d=0.1, s=0, r=0.01), 0, SR)
    return b


def floor_warning(rng: np.random.Generator) -> Array:
    """Shifting Floor is about to change: three rising ticks."""
    b = canvas(0.42, SR)
    for i, f in enumerate([1300, 1500, 1750]):
        put(b, blip("square", f, 0.03, 0.5, duty=0.125), i * 0.12, SR)
    return b


def floor_shift(rng: np.random.Generator) -> Array:
    """The floor shifts: a rumbling crack."""
    b = canvas(0.7, SR)
    rumble = lowpass(noise(rng, 0.6, SR), 60) * adsr(int(0.6 * SR), SR, a=0.01, d=0.5, s=0.0, r=0.05)
    put(b, rumble * 2.0, 0, SR)
    put(b, sweep("sine", 200, 40, 0.5, SR, 0.8, a=0.005, d=0.45, s=0.0, r=0.04), 0, SR)
    put(b, 0.6 * highpass(noise(rng, 0.05, SR), 8) * adsr(int(0.05 * SR), SR, a=0.001, d=0.04, s=0, r=0.005), 0, SR)
    return b


def card_shield(rng: np.random.Generator) -> Array:
    """Shield card: a shimmering swell."""
    n = int(0.6 * SR)
    t = np.arange(n) / SR
    vibrato = 1 + 0.01 * np.sin(TWO_PI * 9 * t)
    sig = sum(np.sin(TWO_PI * np.cumsum(f * vibrato) / SR) * g for f, g in [(1200, 0.5), (1800, 0.35), (2400, 0.25)])
    return sig * adsr(n, SR, a=0.12, d=0.2, s=0.4, r=0.25)


def card_block(rng: np.random.Generator) -> Array:
    """Block card: a heavy slam with a metallic edge."""
    b = canvas(0.4, SR)
    put(b, sweep("sine", 160, 50, 0.3, SR, 1.0, a=0.002, d=0.27, s=0.0, r=0.02), 0, SR)
    put(b, blip("square", 220, 0.12, 0.5, duty=0.25), 0, SR)
    put(b, 0.5 * highpass(noise(rng, 0.1, SR), 10) * adsr(int(0.1 * SR), SR, a=0.001, d=0.09, s=0, r=0.005), 0, SR)
    return b


def card_double(rng: np.random.Generator) -> Array:
    """Double card: two rising pairs, one after the other."""
    b = canvas(0.5, SR)
    for i, (lo, hi) in enumerate([(84, 91), (88, 95)]):
        put(b, blip("square", midi(lo), 0.07, 0.5, duty=0.25), i * 0.16, SR)
        put(b, blip("square", midi(hi), 0.09, 0.5, duty=0.25), i * 0.16 + 0.07, SR)
    return b


def secret_reveal(rng: np.random.Generator) -> Array:
    """Secret Moves reveal: an accelerating drum roll into a cymbal hit and chord."""
    b = canvas(1.3, SR)
    t, gap = 0.0, 0.11
    while t < 0.6:
        hit = lowpass(noise(rng, 0.05, SR), 3) * adsr(int(0.05 * SR), SR, a=0.001, d=0.04, s=0, r=0.005)
        put(b, 0.7 * hit, t, SR)
        t += gap
        gap *= 0.88
    at = 0.66
    put(b, 0.5 * highpass(noise(rng, 0.5, SR), 8) * adsr(int(0.5 * SR), SR, a=0.001, d=0.45, s=0, r=0.04), at, SR)
    for note in (60, 64, 67, 72):
        put(b, tone("square", midi(note), 0.5, SR, 0.25, duty=0.25, a=0.002, d=0.4, s=0.0, r=0.05), at, SR)
    return b


def fog_roll(rng: np.random.Generator) -> Array:
    """Fog rolls in: a soft low whoosh."""
    n = int(0.9 * SR)
    return lowpass(noise(rng, 0.9, SR), 90) * adsr(n, SR, a=0.35, d=0.2, s=0.6, r=0.3) * 3


def emote_pop(rng: np.random.Generator) -> Array:
    """An emote arrives: a cheerful pop."""
    b = canvas(0.14, SR)
    put(b, sweep("sine", 500, 1100, 0.05, SR, 0.9, a=0.002, d=0.04, s=0.0, r=0.01), 0, SR)
    put(b, sweep("sine", 1100, 650, 0.07, SR, 0.7, a=0.002, d=0.06, s=0.0, r=0.01), 0.045, SR)
    return b


def match_start(rng: np.random.Generator) -> Array:
    """Match begins: the classic coin-up two-note chime."""
    b = canvas(0.9, SR)
    put(b, tone("square", midi(83), 0.08, SR, 0.5, duty=0.5, a=0.001, d=0.06, s=0.6, r=0.01), 0, SR)
    put(b, tone("square", midi(88), 0.7, SR, 0.5, duty=0.5, a=0.001, d=0.6, s=0.0, r=0.05), 0.08, SR)
    return b


def countdown_tick(rng: np.random.Generator) -> Array:
    """One beat of a countdown."""
    return blip("square", 800, 0.06, 0.6)


def win(rng: np.random.Generator) -> Array:
    """Victory fanfare."""
    b = canvas(2.0, SR)
    melody = [(72, 0.12), (76, 0.12), (79, 0.12), (84, 0.4), (79, 0.12), (84, 0.8)]
    t = 0.0
    for note, dur in melody:
        put(b, tone("square", midi(note), dur, SR, 0.4, duty=0.5, a=0.002, d=dur * 0.7, s=0.3, r=0.04), t, SR)
        put(b, tone("triangle", midi(note - 12), dur, SR, 0.5, a=0.002, d=dur * 0.8, s=0.4, r=0.04), t, SR)
        t += dur
    for note in (72, 76, 79, 84):
        put(b, tone("square", midi(note), 0.9, SR, 0.15, duty=0.25, a=0.01, d=0.8, s=0.0, r=0.1), 0.85, SR)
    return b


def lose(rng: np.random.Generator) -> Array:
    """Defeat: a slow descending phrase."""
    b = canvas(1.8, SR)
    t = 0.0
    for note, dur in [(64, 0.3), (62, 0.3), (60, 0.3), (55, 0.9)]:
        put(b, tone("triangle", midi(note), dur, SR, 0.8, a=0.01, d=dur * 0.8, s=0.3, r=0.08), t, SR)
        put(b, tone("sine", midi(note - 12), dur, SR, 0.5, a=0.01, d=dur * 0.8, s=0.3, r=0.08), t, SR)
        t += dur
    return b


def draw(rng: np.random.Generator) -> Array:
    """A tie: two even notes and a neutral resolve."""
    b = canvas(1.2, SR)
    for i, (note, dur) in enumerate([(67, 0.25), (67, 0.25), (72, 0.6)]):
        put(b, tone("triangle", midi(note), dur, SR, 0.8, a=0.005, d=dur * 0.8, s=0.3, r=0.05), i * 0.27, SR)
    return b


def coin(rng: np.random.Generator) -> Array:
    """Coin dropped into the slot: the classic two-note ching with a metallic ring."""
    b = canvas(0.75, SR)
    put(b, tone("square", midi(83), 0.07, SR, 0.5, duty=0.5, a=0.001, d=0.05, s=0.6, r=0.01), 0, SR)
    put(b, tone("square", midi(88), 0.65, SR, 0.45, duty=0.5, a=0.001, d=0.55, s=0.0, r=0.05), 0.07, SR)
    # Inharmonic partials make it ring like metal rather than like a chip voice.
    put(b, tone("sine", midi(88) * 2.76, 0.4, SR, 0.18, a=0.001, d=0.35, s=0.0, r=0.03), 0.07, SR)
    put(b, 0.2 * highpass(noise(rng, 0.02, SR), 8) * adsr(int(0.02 * SR), SR, a=0.0005, d=0.018, s=0, r=0.001), 0, SR)
    return b


def crt_boot(rng: np.random.Generator) -> Array:
    """A CRT powering on: a low thunk, a static burst and a rising whine that settles."""
    dur = 1.0
    b = canvas(dur, SR)
    put(b, sweep("sine", 110, 42, 0.22, SR, 1.0, a=0.002, d=0.2, s=0.0, r=0.02), 0, SR)
    put(b, 0.6 * lowpass(noise(rng, 0.18, SR), 24) * adsr(int(0.18 * SR), SR, a=0.001, d=0.16, s=0, r=0.01), 0, SR)
    n = int(0.85 * SR)
    whine = sweep("sine", 400, 5200, 0.85, SR, 0.22, a=0.15, d=0.3, s=0.6, r=0.3)
    put(b, whine, 0.1, SR)
    put(b, 0.05 * lowpass(noise(rng, 0.85, SR), 3) * adsr(n, SR, a=0.1, d=0.3, s=0.5, r=0.3), 0.1, SR)
    put(b, tone("triangle", 60, 0.75, SR, 0.25, a=0.05, d=0.2, s=0.6, r=0.3), 0.25, SR)
    return b


SFX: dict[str, Sfx] = {
    "ui_tap": ui_tap,
    "ui_back": ui_back,
    "ui_toggle": ui_toggle,
    "piece_select": piece_select,
    "move_split": move_split,
    "move_jump": move_jump,
    "convert": convert,
    "invalid": invalid,
    "your_turn": your_turn,
    "pass_turn": pass_turn,
    "wall_appear": wall_appear,
    "floor_warning": floor_warning,
    "floor_shift": floor_shift,
    "card_shield": card_shield,
    "card_block": card_block,
    "card_double": card_double,
    "secret_reveal": secret_reveal,
    "fog_roll": fog_roll,
    "emote_pop": emote_pop,
    "match_start": match_start,
    "countdown_tick": countdown_tick,
    "win": win,
    "lose": lose,
    "draw": draw,
    "coin": coin,
    "crt_boot": crt_boot,
}


# --------------------------------------------------------------------------- music


def kick(sr: int) -> Array:
    """Chip kick drum: a fast downward sine sweep."""
    return sweep("sine", 170, 45, 0.16, sr, 0.9, a=0.001, d=0.14, s=0.0, r=0.01)


def snare(rng: np.random.Generator, sr: int) -> Array:
    """Chip snare: noise plus a short triangle body."""
    n = int(0.13 * sr)
    body = tone("triangle", 190, 0.13, sr, 0.35, a=0.001, d=0.1, s=0.0, r=0.01)
    return body + 0.5 * lowpass(noise(rng, 0.13, sr), 2) * adsr(n, sr, a=0.001, d=0.11, s=0.0, r=0.01)


def hat(rng: np.random.Generator, sr: int, length: float = 0.04) -> Array:
    """Closed hi-hat: a very short burst of high-passed noise."""
    n = int(length * sr)
    return 0.25 * highpass(noise(rng, length, sr), 5) * adsr(n, sr, a=0.0005, d=length * 0.9, s=0.0, r=0.002)


def build_track(
    rng: np.random.Generator,
    *,
    bpm: int,
    bars: int,
    key_root: int,
    minor: bool,
    chords: list[tuple[int, bool]],
    rest_chance: float,
    busy_kick: bool,
) -> Array:
    """Builds a seamless loop: bass, arpeggio, lead melody and drums over a chord cycle.

    chords are (semitones above key_root, is_minor) per bar, repeated for all bars. The render
    has a tail that is folded back onto the start, so the loop point has no gap or click.
    """
    sr = MUSIC_SR
    beat = 60.0 / bpm
    length = bars * 4 * beat
    tail = 1.5
    buf = canvas(length + tail, sr)
    scale = [0, 2, 3, 5, 7, 8, 10] if minor else [0, 2, 4, 5, 7, 9, 11]
    scale_notes = [key_root + 12 * o + s for o in range(0, 3) for s in scale]
    lead_idx = len(scale) + 2

    for bar in range(bars):
        start = bar * 4 * beat
        offset, is_minor = chords[bar % len(chords)]
        root = key_root + offset
        third = root + (3 if is_minor else 4)
        tones = [root, third, root + 7]

        # Bass: steady eighths on the root with an octave lift.
        for i, lift in enumerate([0, 0, 12, 0, 0, 7, 12, 7]):
            put(buf, tone("triangle", midi(root - 24 + lift), beat * 0.5 * 0.92, sr, 0.5, a=0.003, d=0.05, s=0.7, r=0.02), start + i * beat / 2, sr)

        # Arpeggio: sixteenth notes rolling up and down the chord.
        order = [0, 1, 2, 3, 2, 1, 2, 3, 0, 1, 2, 3, 2, 1, 2, 1]
        ladder = [root + 12, third + 12, root + 19, root + 24]
        for i, idx in enumerate(order):
            put(buf, tone("square", midi(ladder[idx]), beat / 4 * 0.85, sr, 0.13, duty=0.25, a=0.002, d=0.03, s=0.5, r=0.01), start + i * beat / 4, sr)

        # Lead: stepwise melody that lands on chord tones on the strong beats.
        i = 0
        while i < 8:
            if rng.random() < rest_chance and i % 4 != 0:
                i += 1
                continue
            if i % 4 == 0:
                nearest = min(range(len(scale_notes)), key=lambda k: abs(scale_notes[k] - (tones[int(rng.integers(0, 3))] + 12)))
                lead_idx = nearest
            else:
                lead_idx = int(np.clip(lead_idx + int(rng.choice([-2, -1, -1, 0, 1, 1, 2])), len(scale), len(scale_notes) - 3))
            steps = 2 if (i % 2 == 0 and i < 7 and rng.random() < 0.35) else 1
            dur = steps * beat / 2
            put(buf, tone("square", midi(scale_notes[lead_idx] + 12), dur * 0.9, sr, 0.2, duty=0.5, a=0.004, d=0.06, s=0.6, r=0.03), start + i * beat / 2, sr)
            i += steps

        # Drums.
        for b in range(4):
            at = start + b * beat
            if b in (0, 2) or (busy_kick and b == 3 and bar % 2 == 1):
                put(buf, kick(sr), at, sr)
            if b in (1, 3):
                put(buf, snare(rng, sr), at, sr)
            put(buf, hat(rng, sr), at, sr)
            put(buf, hat(rng, sr, 0.06 if b % 2 else 0.04), at + beat / 2, sr)

    # Fold the tail onto the start so the loop wraps seamlessly.
    n = int(round(length * sr))
    loop = buf[:n].copy()
    over = buf[n:]
    loop[: len(over)] += over
    return loop * (0.7 / float(np.max(np.abs(loop))))


def menu_theme(rng: np.random.Generator) -> Array:
    """Menu music: upbeat C major, 126 bpm."""
    return build_track(
        rng, bpm=126, bars=16, key_root=48, minor=False,
        chords=[(0, False), (9, True), (5, False), (7, False)],
        rest_chance=0.12, busy_kick=True,
    )


def game_theme(rng: np.random.Generator) -> Array:
    """In-game music: a little tenser, A minor, 112 bpm, sparser melody so it stays out of the way."""
    return build_track(
        rng, bpm=112, bars=16, key_root=45, minor=True,
        chords=[(0, True), (8, False), (3, False), (10, False)],
        rest_chance=0.3, busy_kick=False,
    )


MUSIC: dict[str, Callable[[np.random.Generator], Array]] = {
    "music_menu": menu_theme,
    "music_game": game_theme,
}


# --------------------------------------------------------------------------- arcade room sounds
# Everything the 3D arcade room plays: the room bed (air conditioning, distant voices, laughs),
# four attract-mode game loops, and one-shots for people playing. All at MUSIC_SR (22.05 kHz) to
# keep the files small; the content is low and mid frequency, so nothing is lost.

RSR = MUSIC_SR


def formant_filter(x: Array, sr: int, formants: list[tuple[float, float, float]]) -> Array:
    """Shapes a signal with resonant peaks, given as (centre Hz, width Hz, gain): a vowel."""
    spec = np.fft.rfft(x)
    freqs = np.fft.rfftfreq(len(x), 1 / sr)
    gain = np.full(len(freqs), 0.02)
    for centre, width, g in formants:
        gain += g * np.exp(-0.5 * ((freqs - centre) / width) ** 2)
    return np.fft.irfft(spec * gain, n=len(x))


VOWELS = {
    "a": [(750, 110, 1.0), (1200, 150, 0.6), (2600, 250, 0.25)],
    "e": [(480, 90, 1.0), (1900, 200, 0.5), (2600, 250, 0.25)],
    "o": [(500, 90, 1.0), (850, 120, 0.6), (2500, 250, 0.15)],
    "u": [(320, 70, 1.0), (800, 110, 0.4), (2400, 250, 0.1)],
}


def voice(rng: np.random.Generator, dur: float, f0: float, vowel: str, sr: int = RSR, glide: float = 0.0) -> Array:
    """One breathy voiced syllable: a buzzy source, a vowel filter and a soft envelope."""
    n = int(dur * sr)
    t = np.arange(n) / sr
    pitch = f0 * (1 + glide * t / max(dur, 1e-6)) * (1 + 0.015 * np.sin(TWO_PI * 5.5 * t + rng.uniform(0, 6)))
    source = shape("saw", np.cumsum(pitch) / sr) * 0.6 + 0.35 * noise(rng, dur, sr)
    out = formant_filter(source, sr, VOWELS[vowel])
    return out * adsr(n, sr, a=min(0.03, dur / 3), d=dur * 0.3, s=0.6, r=min(0.06, dur / 3))


def murmur(rng: np.random.Generator, dur: float, people: int, sr: int = RSR) -> Array:
    """Distant crowd chatter: several voices babbling in short vowel syllables, far away and soft."""
    buf = canvas(dur, sr)
    for _ in range(people):
        t = float(rng.uniform(0, 0.5))
        f0 = float(rng.uniform(95, 230))
        while t < dur:
            # A phrase: a few syllables, then a pause.
            for _ in range(int(rng.integers(3, 8))):
                d = float(rng.uniform(0.09, 0.22))
                v = "aeou"[int(rng.integers(0, 4))]
                put(buf, voice(rng, d, f0 * float(rng.uniform(0.9, 1.15)), v, sr) * float(rng.uniform(0.4, 1.0)), t, sr)
                t += d * float(rng.uniform(0.9, 1.3))
            t += float(rng.uniform(0.6, 2.4))
    return lowpass(buf, 5)


def laugh(rng: np.random.Generator, sr: int = RSR) -> Array:
    """A short laugh: falling 'ha-ha-ha' bursts."""
    b = canvas(1.0, sr)
    f0 = float(rng.uniform(190, 260))
    for i in range(5):
        put(b, voice(rng, 0.1, f0 * (1 - 0.07 * i), "a", sr), 0.02 + i * 0.14, sr)
    return b


def cheer(rng: np.random.Generator, sr: int = RSR) -> Array:
    """A small crowd 'ooooh': four voices gliding up and down on an 'o'."""
    b = canvas(1.6, sr)
    for f0 in (150, 190, 230, 280):
        put(b, voice(rng, 1.3, f0 * float(rng.uniform(0.97, 1.03)), "o", sr, glide=0.25) * 0.5, float(rng.uniform(0, 0.12)), sr)
    return b


def ambience(rng: np.random.Generator) -> Array:
    """The room bed: air-conditioning hum, a far-off crowd, distant blips, now and then a laugh or a cheer.

    Every hum frequency is a whole number of cycles in the loop, and whatever rings past the end
    (blips, laughs, filtered noise) is folded back onto the start, so the loop has no seam.
    """
    sr = RSR
    length, tail = 16.0, 1.6
    n = int(round((length + tail) * sr))
    t = np.arange(n) / sr
    hum = 0.5 * np.sin(TWO_PI * 50 * t) + 0.3 * np.sin(TWO_PI * 100 * t) + 0.1 * np.sin(TWO_PI * 150 * t)
    hum *= 0.9 + 0.1 * np.sin(TWO_PI * 0.125 * t)
    air = 0.35 * lowpass(noise(rng, length + tail, sr), 30)
    buf = 0.35 * hum + air
    buf += 0.55 * murmur(rng, length + tail, 7, sr)
    for at, kind in ((3.2, "laugh"), (7.9, "cheer"), (12.4, "laugh")):
        snd = laugh(rng, sr) if kind == "laugh" else cheer(rng, sr)
        put(buf, 0.35 * lowpass(snd, 3), at, sr)
    scale = [76, 79, 83, 86, 88, 91]
    for at in (1.3, 2.9, 5.6, 8.2, 10.4, 13.1, 14.6):
        note = scale[int(rng.integers(0, len(scale)))]
        b = lowpass(blip("square", midi(note), float(rng.choice([0.05, 0.09])), 0.04, sr=sr, duty=0.25), 3)
        put(buf, b, at, sr)
        put(buf, 0.5 * b, at + 0.15, sr)
    m = int(round(length * sr))
    loop = buf[:m].copy()
    over = buf[m:]
    loop[: len(over)] += over
    return loop * (0.55 / float(np.max(np.abs(loop))))


def fold_loop(buf: Array, length: float, sr: int = RSR) -> Array:
    """Folds the tail of a render onto its start so it loops without a seam, and normalises."""
    m = int(round(length * sr))
    loop = buf[:m].copy()
    over = buf[m:]
    loop[: len(over)] += over
    return loop * (0.6 / float(np.max(np.abs(loop))))


def game_shooter(rng: np.random.Generator) -> Array:
    """Attract mode of a space shooter: a driving bass, pew-pew shots and the odd explosion."""
    sr, bpm, bars = RSR, 140, 4
    beat = 60.0 / bpm
    length = bars * 4 * beat
    buf = canvas(length + 1.0, sr)
    bass = [33, 33, 36, 31]
    for bar in range(bars):
        for i in range(8):
            put(buf, tone("saw", midi(bass[bar] + (12 if i % 4 == 3 else 0)), beat * 0.45, sr, 0.3, a=0.002, d=0.05, s=0.6, r=0.03), (bar * 4 + i / 2) * beat, sr)
    for k in range(14):
        at = float(rng.uniform(0, length - 0.2))
        put(buf, sweep("square", float(rng.uniform(1500, 2400)), 260, 0.09, sr, 0.22, a=0.001, d=0.08, s=0.0, r=0.005), at, sr)
    for at in (length * 0.25, length * 0.75):
        put(buf, 0.5 * lowpass(noise(rng, 0.4, sr), 14) * adsr(int(0.4 * sr), sr, a=0.002, d=0.35, s=0, r=0.02), at, sr)
    return fold_loop(buf, length, sr)


def game_platformer(rng: np.random.Generator) -> Array:
    """Attract mode of a platformer: a bouncy major-pentatonic tune with jump bleeps."""
    sr, bpm, bars = RSR, 150, 4
    beat = 60.0 / bpm
    length = bars * 4 * beat
    buf = canvas(length + 1.0, sr)
    tune = [72, 74, 76, 79, 76, 74, 72, 67, 69, 72, 74, 76, 74, 72, 69, 67]
    for i in range(bars * 8):
        put(buf, blip("square", midi(tune[i % len(tune)] + (5 if (i // 16) % 2 else 0)), beat * 0.45, 0.3, sr=sr, duty=0.25), i * beat / 2, sr)
    for bar in range(bars):
        for i, off in enumerate([0, 7, 0, 7]):
            put(buf, tone("triangle", midi(48 + off + (5 if bar % 2 else 0)), beat * 0.9, sr, 0.5, a=0.003, d=0.08, s=0.5, r=0.05), (bar * 4 + i) * beat, sr)
    for at in (length * 0.37, length * 0.62, length * 0.88):
        put(buf, sweep("square", 330, 1200, 0.12, sr, 0.25, a=0.001, d=0.1, s=0.0, r=0.01), at, sr)
    return fold_loop(buf, length, sr)


def game_racer(rng: np.random.Generator) -> Array:
    """Attract mode of a racing game: an engine drone that revs and falls, tyre hiss and start beeps."""
    sr = RSR
    length = 6.0
    n = int((length + 1.0) * sr)
    t = np.arange(n) / sr
    # Engine pitch follows a slow wave with a whole number of periods in the loop, so it wraps.
    rev = 70 + 35 * (0.5 + 0.5 * np.sin(TWO_PI * t / length * 2))
    engine = shape("saw", np.cumsum(rev) / sr) * 0.5 + shape("square", np.cumsum(rev * 2.0) / sr) * 0.15
    engine = lowpass(engine, 6)
    hiss = 0.12 * highpass(noise(rng, length + 1.0, sr), 12) * (0.5 + 0.5 * np.sin(TWO_PI * t / length * 2))
    buf = 0.6 * engine + hiss
    for i, at in enumerate((0.5, 1.0, 1.5)):
        put(buf, blip("square", 440 if i < 2 else 880, 0.12, 0.2, sr=sr), at, sr)
    put(buf, blip("square", 880, 0.4, 0.2, sr=sr), 1.5, sr)
    return fold_loop(buf, length, sr)


def game_fighter(rng: np.random.Generator) -> Array:
    """Attract mode of a fighting game: a minor-key stab, kick-snare thumps and punch hits."""
    sr, bpm, bars = RSR, 120, 4
    beat = 60.0 / bpm
    length = bars * 4 * beat
    buf = canvas(length + 1.0, sr)
    for bar in range(bars):
        for b in range(4):
            at = (bar * 4 + b) * beat
            if b in (0, 2):
                put(buf, kick(sr) * 0.9, at, sr)
            else:
                put(buf, snare(rng, sr) * 0.7, at, sr)
            put(buf, tone("square", midi(45 + (0, 3, 5, 7)[b]), beat * 0.4, sr, 0.22, duty=0.25, a=0.002, d=0.08, s=0.3, r=0.04), at + beat / 2, sr)
    for at in (length * 0.31, length * 0.56, length * 0.81):
        put(buf, sweep("sine", 200, 50, 0.15, sr, 0.9, a=0.001, d=0.13, s=0.0, r=0.01), at, sr)
        put(buf, 0.6 * highpass(noise(rng, 0.06, sr), 6) * adsr(int(0.06 * sr), sr, a=0.0005, d=0.05, s=0, r=0.005), at, sr)
    return fold_loop(buf, length, sr)


def coin_tray(rng: np.random.Generator) -> Array:
    """A coin dropping into the metal tray: a few bright clinks that die away."""
    sr = RSR
    b = canvas(0.7, sr)
    for at, f, v in ((0.0, 3100, 0.7), (0.09, 2600, 0.5), (0.17, 3300, 0.35), (0.22, 2900, 0.2)):
        put(b, tone("sine", f, 0.3, sr, v, a=0.0005, d=0.28, s=0.0, r=0.02), at, sr)
        put(b, 0.4 * tone("sine", f * 2.76, 0.2, sr, v, a=0.0005, d=0.18, s=0.0, r=0.02), at, sr)
    return b


def joystick_rattle(rng: np.random.Generator) -> Array:
    """A joystick thrown left and right: clicky plastic ticks."""
    sr = RSR
    b = canvas(0.5, sr)
    for at in (0.0, 0.07, 0.19, 0.26, 0.38):
        put(b, 0.8 * highpass(noise(rng, 0.02, sr), 5) * adsr(int(0.02 * sr), sr, a=0.0005, d=0.015, s=0, r=0.002), at, sr)
        put(b, blip("square", 180, 0.04, 0.3, sr=sr), at, sr)
    return b


def button_mash(rng: np.random.Generator) -> Array:
    """Rapid button hammering: a burst of soft clacks at uneven intervals."""
    sr = RSR
    b = canvas(0.9, sr)
    at = 0.0
    while at < 0.8:
        put(b, 0.6 * lowpass(noise(rng, 0.025, sr), 3) * adsr(int(0.025 * sr), sr, a=0.0005, d=0.02, s=0, r=0.002), at, sr)
        put(b, blip("square", float(rng.uniform(300, 420)), 0.03, 0.25, sr=sr), at, sr)
        at += float(rng.uniform(0.05, 0.11))
    return b


def pinball_bumper(rng: np.random.Generator) -> Array:
    """A pinball pop bumper: a hard electric 'ding-zap'."""
    sr = RSR
    b = canvas(0.35, sr)
    put(b, sweep("square", 1800, 600, 0.12, sr, 0.5, a=0.001, d=0.1, s=0.0, r=0.01), 0, sr)
    put(b, tone("sine", 2400, 0.3, sr, 0.5, a=0.0005, d=0.28, s=0.0, r=0.02), 0.01, sr)
    return b


def pinball_flipper(rng: np.random.Generator) -> Array:
    """A flipper firing: a solenoid thunk."""
    sr = RSR
    b = canvas(0.2, sr)
    put(b, sweep("sine", 140, 60, 0.12, sr, 1.0, a=0.001, d=0.1, s=0.0, r=0.01), 0, sr)
    put(b, 0.5 * highpass(noise(rng, 0.03, sr), 6) * adsr(int(0.03 * sr), sr, a=0.0005, d=0.025, s=0, r=0.002), 0, sr)
    return b


def ball_roll(rng: np.random.Generator) -> Array:
    """A steel ball rolling down the playfield: a rumble with a rattle that fades."""
    sr = RSR
    n = int(1.2 * sr)
    t = np.arange(n) / sr
    rumble = lowpass(noise(rng, 1.2, sr), 22) * (0.6 + 0.4 * np.sin(TWO_PI * 11 * t)) * np.exp(-t * 1.6)
    return rumble * 2.0


def claw_whirr(rng: np.random.Generator) -> Array:
    """The claw machine motor: a rising then falling whirr with a click at each end."""
    sr = RSR
    b = canvas(1.4, sr)
    put(b, sweep("saw", 120, 260, 0.6, sr, 0.3, a=0.05, d=0.2, s=0.7, r=0.1), 0.05, sr)
    put(b, sweep("saw", 260, 110, 0.6, sr, 0.3, a=0.05, d=0.2, s=0.7, r=0.15), 0.7, sr)
    put(b, 0.5 * highpass(noise(rng, 0.02, sr), 6) * adsr(int(0.02 * sr), sr, a=0.0005, d=0.015, s=0, r=0.002), 0.0, sr)
    put(b, 0.5 * highpass(noise(rng, 0.02, sr), 6) * adsr(int(0.02 * sr), sr, a=0.0005, d=0.015, s=0, r=0.002), 1.35, sr)
    return b


def ticket_printer(rng: np.random.Generator) -> Array:
    """A ticket dispenser chattering out paper: a fast ratchet."""
    sr = RSR
    b = canvas(1.2, sr)
    at = 0.0
    while at < 1.1:
        put(b, 0.7 * highpass(noise(rng, 0.012, sr), 4) * adsr(int(0.012 * sr), sr, a=0.0003, d=0.01, s=0, r=0.001), at, sr)
        put(b, blip("square", 900, 0.015, 0.15, sr=sr), at, sr)
        at += 0.035
    return b


def puck_clack(rng: np.random.Generator) -> Array:
    """An air hockey puck hitting a mallet or the rim: a hard clack with an air hiss."""
    sr = RSR
    b = canvas(0.25, sr)
    put(b, blip("sine", 1500, 0.05, 0.8, sr=sr), 0, sr)
    put(b, 0.6 * highpass(noise(rng, 0.03, sr), 5) * adsr(int(0.03 * sr), sr, a=0.0005, d=0.025, s=0, r=0.002), 0, sr)
    put(b, 0.05 * highpass(noise(rng, 0.2, sr), 8), 0, sr)
    return b


def prize_chime(rng: np.random.Generator) -> Array:
    """A prize won: a little rising arpeggio."""
    sr = RSR
    b = canvas(0.9, sr)
    for i, n in enumerate([79, 83, 86, 91]):
        put(b, blip("triangle", midi(n), 0.3, 0.6, sr=sr), i * 0.09, sr)
    return b


def crowd_ooh(rng: np.random.Generator) -> Array:
    """The crowd reacting to a near miss: a soft 'oooh'."""
    return 0.9 * cheer(rng, RSR)


ROOM_SFX: dict[str, Sfx] = {
    "coin_tray": coin_tray,
    "joystick_rattle": joystick_rattle,
    "button_mash": button_mash,
    "pinball_bumper": pinball_bumper,
    "pinball_flipper": pinball_flipper,
    "ball_roll": ball_roll,
    "claw_whirr": claw_whirr,
    "ticket_printer": ticket_printer,
    "puck_clack": puck_clack,
    "prize_chime": prize_chime,
    "crowd_ooh": crowd_ooh,
}

ROOM_LOOPS: dict[str, Callable[[np.random.Generator], Array]] = {
    "room_ambience": ambience,
    "game_shooter": game_shooter,
    "game_platformer": game_platformer,
    "game_racer": game_racer,
    "game_fighter": game_fighter,
}


# --------------------------------------------------------------------------- output


def write_wav(path: Path, samples: Array, sr: int) -> None:
    """Writes mono 16-bit PCM."""
    data = (np.clip(samples, -1.0, 1.0) * 32767).astype("<i2")
    with wave.open(str(path), "wb") as f:
        f.setnchannels(1)
        f.setsampwidth(2)
        f.setframerate(sr)
        f.writeframes(data.tobytes())


def main() -> None:
    """Generates all sounds and the manifest."""
    default_out = Path(__file__).resolve().parents[2] / "apps" / "web" / "public" / "sounds"
    parser = argparse.ArgumentParser(description="Synthesize the Splitz sounds.")
    parser.add_argument("--out", type=Path, default=default_out, help="output folder")
    out: Path = parser.parse_args().out
    out.mkdir(parents=True, exist_ok=True)

    manifest = []
    # One generator per sound, seeded from the fixed seed and its name, so adding a sound
    # never changes the others.
    for name, make in SFX.items():
        rng = np.random.default_rng([SEED, *name.encode()])
        samples = finish(make(rng), sr=SR)
        write_wav(out / f"{name}.wav", samples, SR)
        manifest.append({"id": name, "file": f"{name}.wav", "kind": "sfx", "loop": False, "durationMs": round(len(samples) / SR * 1000)})
    for name, make in MUSIC.items():
        rng = np.random.default_rng([SEED, *name.encode()])
        samples = make(rng)
        write_wav(out / f"{name}.wav", samples, MUSIC_SR)
        manifest.append({"id": name, "file": f"{name}.wav", "kind": "music", "loop": True, "durationMs": round(len(samples) / MUSIC_SR * 1000)})

    for name, make in ROOM_SFX.items():
        rng = np.random.default_rng([SEED, *name.encode()])
        samples = finish(make(rng), sr=RSR)
        write_wav(out / f"{name}.wav", samples, RSR)
        manifest.append({"id": name, "file": f"{name}.wav", "kind": "sfx", "loop": False, "durationMs": round(len(samples) / RSR * 1000)})
    for name, make in ROOM_LOOPS.items():
        rng = np.random.default_rng([SEED, *name.encode()])
        samples = make(rng)
        write_wav(out / f"{name}.wav", samples, RSR)
        manifest.append({"id": name, "file": f"{name}.wav", "kind": "music", "loop": True, "durationMs": round(len(samples) / RSR * 1000)})

    (out / "manifest.json").write_text(json.dumps({"sounds": manifest}, indent=2) + "\n", encoding="utf-8")
    total = sum(p.stat().st_size for p in out.glob("*.wav"))
    print(f"Wrote {len(manifest)} sounds to {out} ({total / 1024 / 1024:.1f} MB)")


if __name__ == "__main__":
    main()
