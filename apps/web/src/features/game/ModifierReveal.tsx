import { useRef } from 'react';
import { SPECIAL_MODIFIER_IDS } from '@splitz/shared';
import type { ModifierId } from '@splitz/shared';
import { Icon, PageFrame, buttonClasses } from '../../components';
import { useI18n } from '../../i18n';
import type { TranslationKey } from '../../i18n';
import { usePopIn, useRevealRise } from '../../motion';
import { MODIFIER_KEYS } from '../setup';
import { MODIFIER_ICONS } from './config';
import { useReelSpin } from './useReelSpin';

/** The rule text of each modifier: the same wording as How to Play, so the two never disagree. */
const RULE_KEYS: Readonly<Record<ModifierId, TranslationKey>> = {
  none: 'game.reveal.noneBody',
  'secret-moves': 'howTo.mod.secret.body',
  'shifting-floor': 'howTo.mod.shifting.body',
  'power-cards': 'howTo.mod.cards.body',
  fog: 'howTo.mod.fog.body',
};

/**
 * The ACTIVE badge of the lit row; it pops in the moment the reel locks.
 * @param props - Component props.
 * @param props.label - The translated badge text.
 * @returns The badge element.
 */
function ActiveBadge({ label }: { label: string }) {
  const ref = useRef<HTMLSpanElement | null>(null);
  usePopIn(ref);
  return (
    <span ref={ref} className="font-label text-label-sm px-gutter-xs py-1 bg-surface-dim text-primary rounded">
      {label}
    </span>
  );
}

/** Props for `ModifierReveal`. */
export interface ModifierRevealProps {
  /** The modifier of this match. */
  readonly modifier: ModifierId;
  /** True when it was picked at random, so the reel spins before stopping. */
  readonly random: boolean;
  /** Called when the player enters the arena. */
  readonly onEnter: () => void;
}

/**
 * The "Modifier Reveal" screen shown before every match, following the Stitch slot-machine reel:
 * the four modifiers in a reel, the match's one lit, its rule in a card, and ENTER ARENA.
 * @param props - Component props.
 * @param props.modifier - The match modifier.
 * @param props.random - Whether it was picked at random.
 * @param props.onEnter - Called on ENTER ARENA.
 * @returns The screen element.
 */
export function ModifierReveal({ modifier, random, onEnter }: ModifierRevealProps) {
  const { t } = useI18n();
  const { lit, locked } = useReelSpin(modifier, random);
  const name = t(MODIFIER_KEYS[modifier]);
  const ruleRef = useRef<HTMLElement | null>(null);
  useRevealRise(ruleRef, locked);

  return (
    <PageFrame className="justify-between gap-gutter-lg">
      <header className="flex items-center justify-center">
        <h1 className="font-headline text-headline-md text-tertiary text-center">{t('game.reveal.title')}</h1>
      </header>

      <main className="flex flex-col gap-gutter-lg">
        <section className="bg-surface-dim text-on-surface border-2 border-tertiary rounded-lg p-gutter-lg shadow-lip crt-scanlines flex flex-col gap-gutter-md">
          <div className="flex items-center justify-between">
            <span className="font-label text-label-sm text-primary">{t('game.reveal.spin')}</span>
            <span className="font-label text-label-sm text-tertiary" aria-hidden={!locked}>
              {locked ? t('game.reveal.locked') : ''}
            </span>
          </div>
          <ul className="flex flex-col gap-gutter-xs border-2 border-outline bg-surface-container-highest p-gutter-sm rounded" aria-label={t('game.reveal.reelLabel')}>
            {SPECIAL_MODIFIER_IDS.map((id, index) => {
              const on = index === lit;
              return (
                <li
                  key={id}
                  data-lit={on}
                  aria-current={locked && id === modifier ? 'true' : undefined}
                  className={
                    on
                      ? 'min-h-[56px] px-gutter-md py-gutter-sm bg-tertiary-container text-on-tertiary-container border-2 border-outline rounded shadow-lip-xs flex items-center justify-between'
                      : 'min-h-[44px] px-gutter-md py-gutter-xs bg-surface-container-lowest text-on-surface-variant rounded flex items-center justify-between'
                  }
                >
                  <span className="flex items-center gap-gutter-sm">
                    {on && <Icon name={MODIFIER_ICONS[id]} />}
                    <span className={on ? 'font-headline text-headline-md' : 'font-title text-title-md'}>{t(MODIFIER_KEYS[id])}</span>
                  </span>
                  {on && locked ? (
                    <ActiveBadge label={t('game.reveal.active')} />
                  ) : (
                    !on && <Icon name={MODIFIER_ICONS[id]} className="text-title-md" />
                  )}
                </li>
              );
            })}
          </ul>
        </section>

        <article ref={ruleRef} className="bg-surface-container-lowest border-2 border-outline rounded-md p-gutter-lg shadow-lip flex flex-col gap-gutter-xs">
          <h2 className="font-title text-title-lg text-primary">{t('game.reveal.howWorks', { modifier: name })}</h2>
          <p className="font-body text-body-md text-on-surface text-pretty">{t(RULE_KEYS[modifier])}</p>
        </article>
      </main>

      <footer className="flex flex-col gap-gutter-sm">
        <p className="sr-only" role="status" aria-live="polite">
          {locked ? t('game.reveal.announce', { modifier: name }) : ''}
        </p>
        <button
          type="button"
          onClick={onEnter}
          disabled={!locked}
          className={buttonClasses('primary', 'min-h-[52px] w-full')}
        >
          <span>{t('game.reveal.enter')}</span>
          <Icon name="play_arrow" className="rtl:scale-x-[-1]" />
        </button>
      </footer>
    </PageFrame>
  );
}
