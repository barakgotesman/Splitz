import { useCallback, useEffect, useState } from 'react';
import type { CSSProperties } from 'react';
import { CRT_POWER_ON_CLASS, CRT_POWER_ON_EVENT, crtCssVars } from './crtConfig';
import { useCrtAccessibility } from './useCrtAccessibility';
import { useCrtSetting } from './useCrtSetting';
import './crt.css';

const VARS_MAP = crtCssVars();
const VARS = VARS_MAP as CSSProperties;

/**
 * Arcade monitor overlay: scanlines, vignette, glow, rolling band, flicker, glass corners,
 * a cabinet bezel on wide windows and a power-on animation. Decorative only: it never takes
 * pointer events or focus. Mounted once in the app shell above every route.
 * @returns The overlay, or nothing when the effect is off or the system asks for more contrast.
 */
export function CrtOverlay() {
  const { crtOn } = useCrtSetting();
  const { reducedMotion, suppressed } = useCrtAccessibility();
  const active = crtOn && !suppressed;
  const animated = active && !reducedMotion;
  const [powerKey, setPowerKey] = useState<number | null>(animated ? 0 : null);

  // Headline colour fringe is styled from this attribute, so it also follows the setting.
  useEffect(() => {
    const root = document.documentElement;
    if (active) {
      root.dataset.crt = 'on';
      root.style.setProperty('--crt-fringe', VARS_MAP['--crt-fringe'] ?? '1px');
      root.style.setProperty('--crt-fringe-alpha', VARS_MAP['--crt-fringe-alpha'] ?? '0.28');
    } else delete root.dataset.crt;
    return () => {
      delete root.dataset.crt;
    };
  }, [active]);

  // Lets other screens (the 3D menu) replay the power-on when they hand over to the DOM UI.
  useEffect(() => {
    if (!animated) return undefined;
    /** Restarts the animation by remounting it under a new key. */
    const replay = (): void => setPowerKey((k) => (k ?? 0) + 1);
    window.addEventListener(CRT_POWER_ON_EVENT, replay);
    return () => window.removeEventListener(CRT_POWER_ON_EVENT, replay);
  }, [animated]);

  const endPowerOn = useCallback(() => setPowerKey(null), []);

  if (!active) return null;
  return (
    <div className="crt" style={VARS} aria-hidden="true" data-testid="crt-overlay">
      <div className={animated ? 'crt-tube crt-tube-flicker' : 'crt-tube'} />
      {animated && <div className="crt-band" />}
      {animated && powerKey !== null && (
        <div key={powerKey} data-testid="crt-power-on">
          <div className={`${CRT_POWER_ON_CLASS} crt-shutter crt-shutter-top`} onAnimationEnd={endPowerOn} />
          <div className={`${CRT_POWER_ON_CLASS} crt-shutter crt-shutter-bottom`} />
          <div className={`${CRT_POWER_ON_CLASS} crt-flash`} />
        </div>
      )}
    </div>
  );
}
