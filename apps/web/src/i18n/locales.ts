import en from './locales/en.json';
import he from './locales/he.json';
import type { Lang } from '../storage';

/** Every translation key, taken from the English file (a test keeps `he` identical). */
export type TranslationKey = keyof typeof en;

/** All dictionaries by language. */
export const DICTIONARIES: Readonly<Record<Lang, Readonly<Record<string, string>>>> = { en, he };
