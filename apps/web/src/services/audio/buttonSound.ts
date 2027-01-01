import type { SfxId } from './types';

/** Which sound a control asks for through its `data-sfx` attribute. */
const SFX_BY_KIND: Readonly<Record<string, SfxId | null>> = {
  tap: 'ui_tap',
  back: 'ui_back',
  toggle: 'ui_toggle',
  none: null,
};

/** Elements that count as buttons for the shared click sound. */
const CLICKABLE = 'button, a[href], [role="button"], [role="tab"]';

/**
 * Chooses the sound of a click. Any button or link makes `ui_tap`; a control can ask for another
 * sound with `data-sfx="back"` or `"toggle"`, or for none with `data-sfx="none"`. Disabled controls
 * stay silent.
 * @param target - The element that was clicked.
 * @returns The sound id, or null for silence.
 */
export function buttonSoundFor(target: EventTarget | null): SfxId | null {
  if (!(target instanceof Element)) return null;
  const control = target.closest(CLICKABLE);
  if (!control) return null;
  if (control.hasAttribute('disabled') || control.getAttribute('aria-disabled') === 'true') return null;
  const kind = control.closest('[data-sfx]')?.getAttribute('data-sfx') ?? 'tap';
  return kind in SFX_BY_KIND ? SFX_BY_KIND[kind] ?? null : 'ui_tap';
}
