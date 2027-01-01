/**
 * Every tunable of the CRT screen effect. Each layer can be adjusted on its own here.
 * Opacities are kept low on purpose: text must stay WCAG AA (see crt.test.ts for the numbers).
 */
export const CRT_CONFIG = {
  /** Fine horizontal scanlines. */
  scanlines: { periodPx: 3, lineWidthPx: 1, lineAlpha: 0.06 },
  /** Darkened corners. The gradient is clear until `innerStopPct`. */
  vignette: { innerStopPct: 58, cornerAlpha: 0.15 },
  /** Faint phosphor glow along the inside edge of the glass. */
  glow: { alpha: 0.07, blurPx: 34 },
  /** Bright band that drifts down the screen. */
  band: { alpha: 0.055, heightPct: 16, periodSec: 9 },
  /** Low frequency opacity jitter of the tube layer. */
  flicker: { periodSec: 5.5, minOpacity: 0.94 },
  /** Rounded glass corners and the inset shadow. */
  glass: { radiusPx: 12, insetAlpha: 0.32 },
  /** Dark cabinet bezel shown around the phone-width column on wide windows. */
  bezel: { minViewportPx: 560, columnMaxPx: 480, colour: '#0b0a12', edgeColour: '#2a2540' },
  /** Picture expanding from a bright line. */
  powerOn: { durationMs: 520 },
  /** Red and cyan text edge fringe on headlines. */
  fringe: { offsetPx: 1, alpha: 0.28 },
  /** Above every screen and dialog, never interactive. */
  zIndex: 9999,
} as const;

/** DOM event that replays the power-on animation (fired by `requestCrtPowerOn`). */
export const CRT_POWER_ON_EVENT = 'splitz:crt-power-on';

/** CSS class on the power-on shutters. Any element carrying it plays the animation when mounted. */
export const CRT_POWER_ON_CLASS = 'crt-power-on';

/**
 * Turns the config into CSS custom properties consumed by `crt.css`.
 * @returns A map of custom property names to values.
 */
export function crtCssVars(): Record<string, string> {
  const c = CRT_CONFIG;
  return {
    '--crt-scan-period': `${c.scanlines.periodPx}px`,
    '--crt-scan-line': `${c.scanlines.lineWidthPx}px`,
    '--crt-scan-alpha': String(c.scanlines.lineAlpha),
    '--crt-vig-stop': `${c.vignette.innerStopPct}%`,
    '--crt-vig-alpha': String(c.vignette.cornerAlpha),
    '--crt-glow-alpha': String(c.glow.alpha),
    '--crt-glow-blur': `${c.glow.blurPx}px`,
    '--crt-band-alpha': String(c.band.alpha),
    '--crt-band-height': `${c.band.heightPct}%`,
    '--crt-band-period': `${c.band.periodSec}s`,
    '--crt-flicker-period': `${c.flicker.periodSec}s`,
    '--crt-flicker-min': String(c.flicker.minOpacity),
    '--crt-radius': `${c.glass.radiusPx}px`,
    '--crt-inset-alpha': String(c.glass.insetAlpha),
    '--crt-column': `${c.bezel.columnMaxPx}px`,
    '--crt-bezel': c.bezel.colour,
    '--crt-bezel-edge': c.bezel.edgeColour,
    '--crt-power-duration': `${c.powerOn.durationMs}ms`,
    '--crt-fringe': `${c.fringe.offsetPx}px`,
    '--crt-fringe-alpha': String(c.fringe.alpha),
    '--crt-z': String(c.zIndex),
  };
}
