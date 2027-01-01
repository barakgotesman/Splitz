// @vitest-environment jsdom
import { StrictMode } from 'react';
import { act, cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { SPECIAL_MODIFIER_IDS } from '@splitz/shared';
import { I18nProvider } from '../../i18n';
import { gsap } from '../../motion/gsap';
import { setMotionOverride } from '../../motion';
import { ModifierReveal } from './ModifierReveal';

/**
 * Lets every running animation reach its end.
 * @returns Nothing.
 */
function finishAll(): void {
  act(() => {
    gsap.globalTimeline.getChildren(true, true, true).forEach((animation) => {
      animation.progress(1);
    });
  });
}

afterEach(() => {
  cleanup();
  setMotionOverride(null);
  gsap.globalTimeline.clear();
});

describe('the modifier reel driven by a GSAP timeline', () => {
  it('spins, locks on the chosen modifier, enables ENTER ARENA and leaves the rule card clean', () => {
    setMotionOverride(true);
    const target = SPECIAL_MODIFIER_IDS[2] ?? 'fog';
    const { container, getByRole } = render(
      <StrictMode>
        <I18nProvider>
          <ModifierReveal modifier={target} random onEnter={() => undefined} />
        </I18nProvider>
      </StrictMode>,
    );
    const enter = getByRole('button', { name: /./ });
    expect(enter.hasAttribute('disabled')).toBe(true);
    const article = container.querySelector('article');
    expect(article?.style.opacity).toBe('0.35');

    finishAll();
    finishAll();

    const lit = container.querySelector('[data-lit="true"]');
    expect(lit?.getAttribute('aria-current')).toBe('true');
    expect(enter.hasAttribute('disabled')).toBe(false);
    expect(container.querySelector('article')?.getAttribute('style') ?? '').not.toMatch(/opacity|transform/);
  });

  it('locks at once when the player picked the modifier, with nothing animating', () => {
    setMotionOverride(true);
    render(
      <I18nProvider>
        <ModifierReveal modifier="fog" random={false} onEnter={() => undefined} />
      </I18nProvider>,
    );
    const running = gsap.globalTimeline.getChildren(true, true, true).filter((animation) => animation.duration() > 0.3);
    expect(running.length).toBe(0);
  });
});
