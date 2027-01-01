import type { ReactNode } from 'react';
import { useI18n } from '../i18n';
import { LanguageSwitch } from './LanguageSwitch';

/**
 * Arcade cabinet top strip: 1UP / credits readout, controls slot and the racing stripe.
 * @param props - Component props.
 * @param props.children - Extra controls shown next to the language switch (for example the sound toggle).
 * @returns The header element.
 */
export function MarqueeHeader({ children }: { children?: ReactNode }) {
  const { t } = useI18n();
  return (
    <header className="flex flex-col gap-gutter-xs">
      <div className="flex items-center justify-between gap-gutter-xs">
        <div
          dir="ltr"
          className="inline-flex items-center gap-gutter-sm px-gutter-md py-gutter-xs min-h-[44px] bg-surface-container-lowest border-2 border-outline rounded shadow-lip-sm"
        >
          <span className="font-mono text-mono-md text-primary tabular-nums">{t('home.marquee.player')}</span>
          <span className="font-mono text-mono-md text-tertiary tabular-nums">{t('home.marquee.credits')}</span>
        </div>
        <div className="flex items-center gap-gutter-xs">
          <LanguageSwitch />
          {children}
        </div>
      </div>
      <div className="grid grid-cols-3 h-2 border-2 border-outline rounded-sm overflow-hidden" aria-hidden="true">
        <div className="bg-primary" />
        <div className="bg-tertiary" />
        <div className="bg-secondary" />
      </div>
    </header>
  );
}
