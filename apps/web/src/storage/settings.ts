import { z } from 'zod';
import { readJson, writeJson } from './storage';

/** Supported interface languages. */
export type Lang = 'en' | 'he';

const SETTINGS_KEY = 'splitz.settings';
const SETTINGS_VERSION = 1;

const settingsSchema = z.object({
  version: z.literal(SETTINGS_VERSION),
  lang: z.enum(['en', 'he']),
  soundOn: z.boolean(),
});

/** Persisted user preferences. */
export interface Settings {
  readonly lang: Lang;
  readonly soundOn: boolean;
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
  if (stored) return { lang: stored.lang, soundOn: stored.soundOn };
  return { lang: browserLang(), soundOn: true };
}

/**
 * Saves the settings.
 * @param settings - Values to remember.
 * @returns Nothing.
 */
export function saveSettings(settings: Settings): void {
  writeJson('local', SETTINGS_KEY, { version: SETTINGS_VERSION, ...settings });
}
