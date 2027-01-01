import { z } from 'zod';
import { readJson, writeJson } from './storage';

/** Supported interface languages. */
export type Lang = 'en' | 'he';

const SETTINGS_KEY = 'splitz.settings';
const SETTINGS_VERSION = 2;

const settingsSchema = z.object({
  // Version 1 files have no `crtOn`; they still load and the effect defaults to on.
  version: z.union([z.literal(1), z.literal(SETTINGS_VERSION)]),
  lang: z.enum(['en', 'he']),
  soundOn: z.boolean(),
  crtOn: z.boolean().default(true),
});

/** Persisted user preferences. */
export interface Settings {
  readonly lang: Lang;
  readonly soundOn: boolean;
  /** Whether the arcade CRT screen effect is shown. */
  readonly crtOn: boolean;
}

/**
 * Chooses the default language: the browser language when it is Hebrew, otherwise English.
 * @returns The default language.
 */
function browserLang(): Lang {
  const nav = typeof navigator === 'undefined' ? '' : navigator.language.toLowerCase();
  return nav.startsWith('he') ? 'he' : 'en';
}

/**
 * Loads the saved settings. The saved choice wins, then the browser language, then English.
 * @returns The settings to start with.
 */
export function loadSettings(): Settings {
  const stored = readJson('local', SETTINGS_KEY, settingsSchema, null);
  if (stored) return { lang: stored.lang, soundOn: stored.soundOn, crtOn: stored.crtOn };
  return { lang: browserLang(), soundOn: true, crtOn: true };
}

/**
 * Saves the settings.
 * @param settings - Values to remember.
 * @returns Nothing.
 */
export function saveSettings(settings: Settings): void {
  writeJson('local', SETTINGS_KEY, { version: SETTINGS_VERSION, ...settings });
}
