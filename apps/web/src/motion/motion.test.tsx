// @vitest-environment jsdom
import { StrictMode, useRef } from 'react';
import { act, cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CountUp } from '../components/CountUp';
import { ConfirmDialog } from '../features/game/ConfirmDialog';
import { burstConfetti } from './confetti';
import { slideOffset } from './direction';
import { motionEnabled, setMotionOverride } from './enabled';
import { gsap } from './gsap';
import { createReelTimeline } from './reel';
import { useCelebration } from './useCelebration';
import type { CelebrationTone } from './useCelebration';
import { useScreenEntrance } from './useScreenEntrance';
import { staggerEach, useStagger } from './useStagger';
import { usePop } from './usePop';

/**
 * Installs a controllable `matchMedia`.
 * @param reduced - Whether the reduced-motion query matches.
 * @returns Nothing.
 */
function stubMatchMedia(reduced: boolean): void {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query.includes('reduce') && !query.includes('no-preference') ? reduced : !reduced && query.includes('no-preference'),
    media: query,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
    addListener: () => undefined,
    removeListener: () => undefined,
    onchange: null,
    dispatchEvent: () => false,
  }));
}

/**
 * Lets every running tween reach its end, as if the time had passed.
 * @returns Nothing.
 */
function finishAll(): void {
  act(() => {
    gsap.globalTimeline.getChildren(true, true, true).forEach((animation) => {
      if (animation.repeat() === -1) return;
      animation.progress(1);
    });
  });
}

/**
 * How many animations are alive on the global timeline.
 * @returns The count.
 */
function alive(): number {
  return gsap.globalTimeline.getChildren(true, true, true).length;
}

/**
 * A screen that uses the entrance and stagger hooks.
 * @returns The element.
 */
function Screen() {
  const ref = useRef<HTMLDivElement | null>(null);
  useScreenEntrance(ref);
  useStagger(ref);
  return (
    <div ref={ref} data-testid="root">
      <button type="button" data-stagger>
        a
      </button>
      <button type="button" data-stagger>
        b
      </button>
    </div>
  );
}

/**
 * Pulses when the number changes.
 * @param props - Component props.
 * @param props.n - The trigger.
 * @returns The element.
 */
function Pulse({ n }: { n: number }) {
  const ref = useRef<HTMLSpanElement | null>(null);
  usePop(ref, n);
  return <span ref={ref} data-testid="pulse">{n}</span>;
}

/**
 * A banner with the result celebration.
 * @param props - Component props.
 * @param props.tone - How the match ended.
 * @returns The element.
 */
function Banner({ tone }: { tone: CelebrationTone }) {
  const ref = useRef<HTMLElement | null>(null);
  useCelebration(ref, tone);
  return <section ref={ref} data-testid="banner">banner</section>;
}

beforeEach(() => {
  stubMatchMedia(false);
});

afterEach(() => {
  cleanup();
  setMotionOverride(null);
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  gsap.globalTimeline.clear();
});

describe('motionEnabled', () => {
  it('is off in the test environment by default', () => {
    expect(motionEnabled()).toBe(false);
  });

  it('can be forced on and off', () => {
    setMotionOverride(true);
    expect(motionEnabled()).toBe(true);
    setMotionOverride(false);
    expect(motionEnabled()).toBe(false);
  });

  it('is off under prefers-reduced-motion and on otherwise', () => {
    vi.stubEnv('MODE', 'production');
    stubMatchMedia(true);
    expect(motionEnabled()).toBe(false);
    stubMatchMedia(false);
    expect(motionEnabled()).toBe(true);
  });

  it('is off when the user setting marks <html data-motion="off">', () => {
    vi.stubEnv('MODE', 'production');
    document.documentElement.setAttribute('data-motion', 'off');
    expect(motionEnabled()).toBe(false);
    document.documentElement.removeAttribute('data-motion');
    expect(motionEnabled()).toBe(true);
  });
});

describe('slideOffset', () => {
  it('slides from the reading-start side: left in English, right in Hebrew', () => {
    expect(slideOffset('start', 20, 'ltr')).toBe(-20);
    expect(slideOffset('end', 20, 'ltr')).toBe(20);
    expect(slideOffset('start', 20, 'rtl')).toBe(20);
    expect(slideOffset('end', 20, 'rtl')).toBe(-20);
  });

  it('follows the document direction by default', () => {
    document.documentElement.dir = 'rtl';
    expect(slideOffset('start', 10)).toBe(10);
    document.documentElement.dir = 'ltr';
  });
});

describe('staggerEach', () => {
  it('keeps the whole stagger under the cap', () => {
    expect(staggerEach(1)).toBe(0);
    expect(staggerEach(3) * 2).toBeLessThanOrEqual(0.24 + 1e-9);
    expect(staggerEach(20) * 19).toBeLessThanOrEqual(0.24 + 1e-9);
  });
});

describe('hooks with motion disabled', () => {
  it('start no animation and leave content untouched', () => {
    const { getByTestId } = render(<Screen />);
    expect(alive()).toBe(0);
    expect(getByTestId('root').getAttribute('style')).toBeNull();
  });

  it('show the count target at once', () => {
    const { getByTestId } = render(<CountUp value={7} count={{ fromZero: true }} data-testid="n" />);
    expect(getByTestId('n').textContent).toBe('7');
  });
});

describe('hooks with motion enabled', () => {
  beforeEach(() => setMotionOverride(true));

  it('animate a screen in, then clear every inline style', () => {
    const { getByTestId } = render(<Screen />);
    expect(alive()).toBeGreaterThan(0);
    expect(getByTestId('root').style.opacity).toBe('0');
    // The screen is never made unclickable while it opens.
    expect(getByTestId('root').style.pointerEvents).toBe('');
    finishAll();
    expect(getByTestId('root').getAttribute('style') ?? '').not.toMatch(/opacity|transform|transition/);
    for (const button of Array.from(document.querySelectorAll('button'))) {
      expect(button.getAttribute('style') ?? '').not.toMatch(/opacity|transform|transition/);
    }
  });

  it('leaves no tween alive after unmount and restores the element', () => {
    const { unmount } = render(<Screen />);
    expect(alive()).toBeGreaterThan(0);
    unmount();
    expect(alive()).toBe(0);
  });

  it('survives React StrictMode double mounting', () => {
    const { getByTestId, unmount } = render(
      <StrictMode>
        <Screen />
      </StrictMode>,
    );
    finishAll();
    expect(getByTestId('root').getAttribute('style') ?? '').not.toMatch(/opacity|transform/);
    unmount();
    expect(alive()).toBe(0);
  });

  it('pops only on change, not on mount, and clears the transform', () => {
    const { getByTestId, rerender } = render(<Pulse n={1} />);
    expect(alive()).toBe(0);
    rerender(<Pulse n={2} />);
    expect(alive()).toBeGreaterThan(0);
    finishAll();
    expect(getByTestId('pulse').getAttribute('style') ?? '').not.toMatch(/transform/);
  });

  it('counts up to exactly the target, also under StrictMode', () => {
    const { getByTestId, unmount } = render(
      <StrictMode>
        <CountUp value={12} count={{ fromZero: true, duration: 0.5 }} data-testid="n" />
      </StrictMode>,
    );
    expect(Number(getByTestId('n').textContent)).toBeLessThan(12);
    finishAll();
    expect(getByTestId('n').textContent).toBe('12');
    unmount();
    expect(alive()).toBe(0);
  });

  it('counts down and up to each new value', () => {
    const { getByTestId, rerender } = render(<CountUp value={5} data-testid="n" />);
    rerender(<CountUp value={2} data-testid="n" />);
    finishAll();
    expect(getByTestId('n').textContent).toBe('2');
    rerender(<CountUp value={9} data-testid="n" />);
    finishAll();
    expect(getByTestId('n').textContent).toBe('9');
  });

  it('does nothing under reduced motion even when forced on a reduced-motion browser', () => {
    setMotionOverride(null);
    vi.stubEnv('MODE', 'production');
    stubMatchMedia(true);
    const { getByTestId } = render(<Screen />);
    expect(alive()).toBe(0);
    expect(getByTestId('root').getAttribute('style')).toBeNull();
  });
});

describe('confetti', () => {
  beforeEach(() => setMotionOverride(true));

  it('adds a decorative overlay and removes it when the burst ends', () => {
    burstConfetti({ x: 100, y: 100 });
    const overlay = document.querySelector('[data-testid="confetti"]');
    expect(overlay).not.toBeNull();
    expect(overlay?.getAttribute('aria-hidden')).toBe('true');
    expect(overlay?.children.length).toBeGreaterThan(0);
    finishAll();
    expect(document.querySelector('[data-testid="confetti"]')).toBeNull();
  });

  it('removes everything when disposed early', () => {
    const burst = burstConfetti({ x: 0, y: 0 });
    burst.dispose();
    burst.dispose();
    expect(document.querySelector('[data-testid="confetti"]')).toBeNull();
    expect(alive()).toBe(0);
  });
});

describe('createReelTimeline', () => {
  it('ends on the target row and reports it once', () => {
    const steps: number[] = [];
    const done = vi.fn();
    const timeline = createReelTimeline({ rows: 4, target: 2, seconds: 1, onStep: (row) => steps.push(row), onDone: done });
    timeline.progress(1);
    expect(done).toHaveBeenCalledTimes(1);
    expect(steps.at(-1)).toBe(2);
    timeline.kill();
  });
});

describe('useCelebration', () => {
  beforeEach(() => setMotionOverride(true));

  it('throws confetti for a win and removes it when it ends or the screen closes', () => {
    const { unmount } = render(<Banner tone="win" />);
    finishAll();
    finishAll();
    expect(document.querySelector('[data-testid="confetti"]')).toBeNull();
    unmount();
    expect(alive()).toBe(0);
  });

  it('removes a running burst on unmount', () => {
    const { unmount } = render(<Banner tone="win" />);
    act(() => {
      gsap.globalTimeline.getChildren(true, true, true)[0]?.progress(1);
    });
    expect(document.querySelector('[data-testid="confetti"]')).not.toBeNull();
    unmount();
    expect(document.querySelector('[data-testid="confetti"]')).toBeNull();
    expect(alive()).toBe(0);
  });

  it.each(['lose', 'draw'] as const)('shakes or pulses the banner for a %s and leaves no inline style', (tone) => {
    const { getByTestId } = render(<Banner tone={tone} />);
    expect(alive()).toBeGreaterThan(0);
    finishAll();
    expect(getByTestId('banner').getAttribute('style') ?? '').not.toMatch(/transform|opacity/);
  });
});

describe('dialogs and StrictMode pops', () => {
  beforeEach(() => setMotionOverride(true));

  it('scales a dialog in over a fading backdrop and clears both afterwards', () => {
    const { getByRole } = render(
      <ConfirmDialog title="t" body="b" confirmLabel="ok" cancelLabel="no" onConfirm={() => undefined} onCancel={() => undefined} />,
    );
    const panel = getByRole('alertdialog');
    expect(panel.style.opacity).toBe('0');
    expect(panel.parentElement?.style.opacity).toBe('0');
    // No blur anywhere: the backdrop is a plain fade.
    expect(panel.parentElement?.className).not.toMatch(/blur/);
    finishAll();
    expect(panel.getAttribute('style') ?? '').not.toMatch(/opacity|transform/);
    expect(panel.parentElement?.getAttribute('style') ?? '').not.toMatch(/opacity/);
  });

  it('does not pop on a StrictMode mount', () => {
    render(
      <StrictMode>
        <Pulse n={1} />
      </StrictMode>,
    );
    expect(alive()).toBe(0);
  });
});
