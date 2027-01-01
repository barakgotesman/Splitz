import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { Icon, IdleBob, MarqueeHeader, PixelBlob, SoundToggle, buttonClasses } from '../../components';
import { useI18n } from '../../i18n';
import { useScreenEntrance, useStagger } from '../../motion';
import type { TranslationKey } from '../../i18n';
import { CrtToggle } from '../crt';
import { useSoundSetting } from './useSoundSetting';

interface ModeLink {
  readonly to: string;
  readonly icon: string;
  readonly labelKey: TranslationKey;
  readonly variant: 'primary' | 'secondary' | 'gold';
}

const MODES: readonly ModeLink[] = [
  { to: '/setup/cpu', icon: 'smart_toy', labelKey: 'home.mode.cpu', variant: 'primary' },
  { to: '/setup/2p', icon: 'group', labelKey: 'home.mode.twoPlayers', variant: 'secondary' },
  { to: '/join', icon: 'public', labelKey: 'home.mode.online', variant: 'gold' },
];

const FOOTER_LINK =
  'min-h-[48px] px-gutter-md py-gutter-sm bg-surface-container-lowest text-on-surface border-2 border-outline rounded shadow-lip-sm hover:bg-surface-container-high active:translate-y-[2px] active:shadow-lip-xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary inline-flex items-center justify-center gap-gutter-xs font-label text-label-lg';

/**
 * A big mode button: icon and label on one side, a chevron that mirrors in RTL on the other.
 * @param props - Component props.
 * @param props.mode - The mode to link to.
 * @param props.label - Translated label.
 * @returns The link element.
 */
function ModeButton({ mode, label }: { mode: ModeLink; label: string }) {
  return (
    <Link to={mode.to} data-stagger className={buttonClasses(mode.variant, 'min-h-[52px] justify-between')}>
      <span className="inline-flex items-center gap-gutter-sm">
        <Icon name={mode.icon} />
        <span>{label}</span>
      </span>
      <Icon name="chevron_right" className="rtl:scale-x-[-1]" />
    </Link>
  );
}

/**
 * The Home screen: marquee strip, CRT hero, three mode buttons and the footer links.
 * @returns The screen element.
 */
export function HomeScreen() {
  const { t } = useI18n();
  const { soundOn, toggleSound } = useSoundSetting();
  const ref = useRef<HTMLDivElement | null>(null);
  useScreenEntrance(ref);
  useStagger(ref);

  useEffect(() => {
    document.title = t('home.pageTitle');
  }, [t]);

  return (
    <div ref={ref} className="pad-safe mx-auto w-full max-w-[480px] min-h-dvh flex flex-col justify-between gap-gutter-md">
      <MarqueeHeader>
        <CrtToggle />
        <SoundToggle soundOn={soundOn} onToggle={toggleSound} />
      </MarqueeHeader>

      <main className="flex flex-col gap-gutter-md">
        <section data-stagger className="bg-surface-dim text-on-surface border-2 border-tertiary rounded-lg p-gutter-lg shadow-lip crt-scanlines">
          <div className="flex flex-col items-center text-center gap-gutter-md">
            <div className="inline-flex items-center px-gutter-md py-gutter-xs bg-tertiary text-on-tertiary border-2 border-outline rounded">
              <span className="font-label text-label-sm tracking-wider">{t('home.coin')}</span>
            </div>
            <div dir="ltr" className="flex items-center justify-center gap-gutter-sm py-gutter-xs">
              <IdleBob>
                <PixelBlob kind="goop" />
              </IdleBob>
              <div className="flex flex-col items-center">
                <span className="font-headline text-headline-md text-tertiary" aria-hidden="true">
                  ⇄
                </span>
                <span className="font-label text-label-sm text-primary">{t('home.vs')}</span>
              </div>
              <IdleBob phase={0.22}>
                <PixelBlob kind="poppy" />
              </IdleBob>
            </div>
            <h1 className="font-display text-display-lg-mobile text-tertiary tracking-wider">{t('home.heroTitle')}</h1>
            <p className="font-body text-body-md text-on-surface text-pretty max-w-prose">{t('home.heroSubtitle')}</p>
          </div>
        </section>

        <nav aria-label={t('home.modes')} className="flex flex-col gap-gutter-sm">
          {MODES.map((mode) => (
            <ModeButton key={mode.to} mode={mode} label={t(mode.labelKey)} />
          ))}
        </nav>
      </main>

      <footer data-stagger className="grid grid-cols-2 gap-gutter-sm pt-gutter-xs">
        <Link to="/how-to-play" className={FOOTER_LINK}>
          <Icon name="menu_book" className="text-primary" />
          <span>{t('home.howToPlay')}</span>
        </Link>
        <Link to="/scoreboard" className={FOOTER_LINK}>
          <Icon name="trophy" className="text-tertiary" />
          <span>{t('home.scoreboard')}</span>
        </Link>
      </footer>
    </div>
  );
}
