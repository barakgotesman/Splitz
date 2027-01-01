import { useI18n } from '../i18n';
import type { Lang } from '../storage';

const LANGS: readonly Lang[] = ['en', 'he'];
const BASE =
  'min-h-[44px] min-w-[44px] px-gutter-sm font-label text-label-sm cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-primary';

/**
 * EN / Hebrew segmented switch. It stays LTR so the order of the two options never flips.
 * @returns The switch element.
 */
export function LanguageSwitch() {
  const { lang, setLang, t } = useI18n();
  return (
    <div
      dir="ltr"
      role="group"
      data-sfx="toggle"
      aria-label={t('lang.switchLabel')}
      className="inline-flex items-center bg-surface-container-lowest border-2 border-outline rounded shadow-lip-sm overflow-hidden"
    >
      {LANGS.map((code) => (
        <button
          key={code}
          type="button"
          lang={code}
          aria-pressed={lang === code}
          onClick={() => setLang(code)}
          className={`${BASE} ${
            lang === code ? 'bg-tertiary text-on-tertiary' : 'text-on-surface-variant hover:bg-surface-container-high'
          }`}
        >
          {t(code === 'en' ? 'lang.en' : 'lang.he')}
        </button>
      ))}
    </div>
  );
}
