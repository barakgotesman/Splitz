import { CARDS } from '@splitz/shared';
import type { Card } from '@splitz/shared';
import { Icon } from '../../components';
import { useI18n } from '../../i18n';
import type { TranslationKey } from '../../i18n';

const CARD_ICONS: Readonly<Record<Card, string>> = { shield: 'shield', block: 'block', double: 'call_split' };

const CARD_HINTS: Readonly<Record<Card, TranslationKey>> = {
  shield: 'game.card.shield.hint',
  block: 'game.card.block.hint',
  double: 'game.card.double.hint',
};

/** Props for `CardTray`. */
export interface CardTrayProps {
  /** Cards the player still holds (used ones are crossed out). */
  readonly held: Readonly<Record<Card, boolean>>;
  /** Cards that can be played right now. */
  readonly playable: Readonly<Record<Card, boolean>>;
  /** The card waiting for its target, if any. */
  readonly armed: Card | null;
  /** True when Double is on and the extra split is still to come. */
  readonly doubleOn: boolean;
  readonly onPress: (card: Card) => void;
}

/**
 * The Power Cards tray in the thumb zone: Shield, Block and Double, one of each per match.
 * A card you hold but cannot play right now (not your turn, or a card already played this turn)
 * is dimmed; a used card is crossed out.
 * @param props - Component props.
 * @param props.held - Cards still held.
 * @param props.playable - Cards playable now.
 * @param props.armed - Card waiting for its target.
 * @param props.doubleOn - Whether Double is on.
 * @param props.onPress - Called with the pressed card.
 * @returns The tray element.
 */
export function CardTray({ held, playable, armed, doubleOn, onPress }: CardTrayProps) {
  const { t } = useI18n();
  return (
    <div role="group" aria-label={t('game.cards.label')} className="grid grid-cols-3 gap-gutter-xs">
      {CARDS.map((card) => {
        const used = !held[card];
        const on = armed === card || (card === 'double' && doubleOn);
        const name = t(`game.card.${card}`);
        return (
          <button
            key={card}
            type="button"
            disabled={!playable[card]}
            aria-pressed={on}
            aria-label={used ? t('game.card.used', { card: name }) : name}
            onClick={() => onPress(card)}
            className={`min-h-[56px] px-gutter-xs py-gutter-xs border-2 border-outline rounded shadow-lip-sm flex flex-col items-center justify-center gap-px cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary active:translate-y-[2px] active:shadow-lip-xs transition-transform duration-75 ease-out disabled:cursor-not-allowed disabled:shadow-none ${
              on
                ? 'bg-tertiary-container text-on-tertiary-container'
                : 'bg-surface-container-lowest text-on-surface hover:bg-surface-container-high'
            } ${used ? 'opacity-40' : !playable[card] ? 'opacity-70' : ''}`}
          >
            <span className="inline-flex items-center gap-gutter-xs">
              <Icon name={CARD_ICONS[card]} className="text-title-md" />
              <span className={`font-label text-label-sm ${used ? 'line-through' : ''}`}>{name}</span>
            </span>
            <span className="font-label text-[10px] leading-3 text-on-surface-variant">{used ? t('game.card.usedShort') : t(CARD_HINTS[card])}</span>
          </button>
        );
      })}
    </div>
  );
}
