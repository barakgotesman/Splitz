import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { loadSettings, saveSettings } from '../storage';
import type { Lang } from '../storage';
import { DICTIONARIES } from './locales';
import type { TranslationKey } from './locales';

/** What `useI18n` returns. */
export interface I18nValue {
  readonly lang: Lang;
  readonly dir: 'ltr' | 'rtl';
  readonly setLang: (lang: Lang) => void;
  readonly t: (key: TranslationKey, params?: Readonly<Record<string, string | number>>) => string;
}

const I18nContext = createContext<I18nValue | null>(null);

/**
 * Gives the app the current language, its translate function and a language setter.
 * It keeps `lang` and `dir` on `<html>` in sync; only the UI mirrors, the board never does.
 * @param props - Component props.
 * @param props.children - App content.
 * @returns The provider element.
 */
export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(() => loadSettings().lang);
  const dir: 'ltr' | 'rtl' = lang === 'he' ? 'rtl' : 'ltr';

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = dir;
  }, [lang, dir]);

  const setLang = useCallback((next: Lang) => {
    setLangState(next);
    saveSettings({ ...loadSettings(), lang: next });
  }, []);

  const t = useCallback<I18nValue['t']>(
    (key, params) => {
      const text = DICTIONARIES[lang][key] ?? DICTIONARIES.en[key] ?? key;
      if (!params) return text;
      return text.replace(/\{(\w+)\}/g, (_m, name: string) => String(params[name] ?? ''));
    },
    [lang],
  );

  const value = useMemo(() => ({ lang, dir, setLang, t }), [lang, dir, setLang, t]);
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

/**
 * Reads the i18n context.
 * @returns The current language helpers.
 * @throws If used outside `I18nProvider`.
 */
export function useI18n(): I18nValue {
  const value = useContext(I18nContext);
  if (!value) throw new Error('useI18n must be used inside I18nProvider');
  return value;
}
