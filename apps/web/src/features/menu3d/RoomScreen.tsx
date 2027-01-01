import { Suspense, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { LanguageSwitch, SoundToggle } from '../../components';
import { useI18n } from '../../i18n';
import type { TranslationKey } from '../../i18n';
import { RoomCanvas, detectWebGL } from '../../rendering/room';
import { SetupCpuLazy } from '../setup';
import { useSoundSetting } from '../home/useSoundSetting';
import { decideRoomMode } from './fallback';
import { MENU3D_CONFIG } from './config';
import { buildRoomLabels } from './labels';
import { usePrefersReducedMotion } from './usePrefersReducedMotion';
import { useRoomController } from './useRoomController';

/** A destination in the accessible list. */
interface MenuLink {
  readonly to: string;
  readonly labelKey: TranslationKey;
}

const MENU_LINKS: readonly MenuLink[] = [
  { to: '/setup/cpu', labelKey: 'room.menu.cpu' },
  { to: '/setup/2p', labelKey: 'room.menu.twoPlayers' },
  { to: '/join', labelKey: 'room.menu.online' },
  { to: '/how-to-play', labelKey: 'room.menu.howTo' },
  { to: '/scoreboard', labelKey: 'room.menu.scoreboard' },
  { to: '/', labelKey: 'room.menu.classic' },
];

const PILL =
  'min-h-[44px] min-w-[44px] px-gutter-lg inline-flex items-center justify-center rounded border-2 font-label text-label-lg shadow-lip-sm cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-phosphor-mint';

/**
 * The 3D arcade-room main menu (prototype). A three.js canvas shows the room; tapping the SPLITZ
 * cabinet flies the camera into its screen, the CRT boots behind a real loading bar, and the real
 * DOM screen then cross-fades in over it. The DOM is never drawn into a texture. Without WebGL it
 * renders the classic Home it is given. A hidden-but-real list of links gives keyboard and
 * screen-reader users the same destinations.
 * @param props - Component props.
 * @param props.fallback - The classic 2D Home, shown when WebGL is missing or fails.
 * @returns The screen element.
 */
export function RoomScreen({ fallback }: { fallback: ReactNode }) {
  const { t, dir } = useI18n();
  const navigate = useNavigate();
  const { soundOn, toggleSound } = useSoundSetting();
  const reducedMotion = usePrefersReducedMotion();
  const [webgl] = useState(detectWebGL);
  const [rendererFailed, setRendererFailed] = useState(false);
  const [fadeIn, setFadeIn] = useState(false);
  const labels = useMemo(() => buildRoomLabels(t), [t]);
  const { flow, bootProgress, soon, onPick, onAspect, onRenderer, skip, back } = useRoomController(reducedMotion);
  const mode = decideRoomMode({ webgl, rendererFailed });
  const inUi = flow.phase === 'ui';
  const idle = flow.phase === 'idle';

  useEffect(() => {
    document.title = t('room.pageTitle');
  }, [t]);

  // Escape backs out of the flight or the boot.
  useEffect(() => {
    /**
     * Returns to the doorway on Escape.
     * @param event - The key press.
     * @returns Nothing.
     */
    function onKey(event: KeyboardEvent): void {
      if (event.key === 'Escape') back();
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [back]);

  // The cross-fade: the real screen fades in over the CRT, then the route takes over under it.
  useEffect(() => {
    if (!inUi) {
      setFadeIn(false);
      return undefined;
    }
    if (reducedMotion) {
      navigate(MENU3D_CONFIG.destination);
      return undefined;
    }
    const raf = requestAnimationFrame(() => setFadeIn(true));
    const timer = window.setTimeout(() => navigate(MENU3D_CONFIG.destination), MENU3D_CONFIG.crossFadeMs + 60);
    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(timer);
    };
  }, [inUi, reducedMotion, navigate]);

  if (mode === 'classic') return <>{fallback}</>;

  const percent = Math.round(bootProgress * 100);
  const status = flow.phase === 'booting' ? t('room.loadingPercent', { percent }) : soon ? t('room.machine.soon', { machine: t(`room.machine.${soon}`) }) : '';

  return (
    <div className="fixed inset-0 overflow-hidden bg-ink text-on-surface">
      <RoomCanvas
        labels={labels}
        dir={dir}
        reducedMotion={reducedMotion}
        onPick={onPick}
        onAspect={onAspect}
        onRenderer={onRenderer}
        onFail={() => setRendererFailed(true)}
      />

      <h1 className="sr-only">{t('room.scene')}</h1>
      <p role="status" aria-live="polite" className="sr-only">
        {status}
      </p>

      <div className={`pointer-events-none absolute inset-x-0 top-0 z-20 flex items-start justify-between gap-gutter-md p-gutter-lg ${idle ? '' : 'invisible'}`}>
        <div className="pointer-events-auto">
          <LanguageSwitch />
        </div>
        <div className="pointer-events-auto">
          <SoundToggle soundOn={soundOn} onToggle={toggleSound} />
        </div>
      </div>

      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 flex flex-col items-center gap-gutter-sm p-gutter-lg pb-[max(24px,env(safe-area-inset-bottom))]">
        {soon && idle ? (
          <p className={`${PILL} pointer-events-none border-outline-variant bg-ink/80 text-on-inverse-surface`}>
            {t('room.machine.soon', { machine: t(`room.machine.${soon}`) })}
          </p>
        ) : null}
        {idle ? (
          <p className={`${PILL} pointer-events-none border-phosphor-mint bg-ink/75 text-phosphor-mint motion-safe:animate-pulse`}>
            {t('room.tapHint')}
          </p>
        ) : null}
        {flow.phase === 'flying' || flow.phase === 'booting' ? (
          <button
            type="button"
            onClick={skip}
            className={`${PILL} pointer-events-auto self-end border-outline bg-tertiary-container text-on-tertiary-container active:translate-y-[2px]`}
          >
            {t('room.skipIntro')}
          </button>
        ) : null}
      </div>

      <nav
        aria-label={t('room.menu.label')}
        className="sr-only focus-within:not-sr-only focus-within:absolute focus-within:inset-x-gutter-lg focus-within:top-20 focus-within:z-30 focus-within:rounded-lg focus-within:border-2 focus-within:border-phosphor-mint focus-within:bg-ink/95 focus-within:p-gutter-md"
      >
        <ul className="flex flex-col gap-gutter-xs">
          {MENU_LINKS.map((link) => (
            <li key={link.to}>
              <Link
                to={link.to}
                className="flex min-h-[44px] items-center rounded px-gutter-md font-label text-label-lg text-phosphor-mint focus-visible:bg-phosphor-mint focus-visible:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-tertiary-container"
              >
                {t(link.labelKey)}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      {inUi ? (
        <div
          aria-hidden="true"
          inert
          className="pointer-events-none absolute inset-0 z-40 overflow-y-auto bg-background transition-opacity ease-out"
          style={{ opacity: fadeIn ? 1 : 0, transitionDuration: `${MENU3D_CONFIG.crossFadeMs}ms` }}
        >
          <Suspense fallback={null}>
            <SetupCpuLazy />
          </Suspense>
        </div>
      ) : null}
    </div>
  );
}
