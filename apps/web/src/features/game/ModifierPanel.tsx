import { FLOOR_CONFIG } from '@splitz/shared';
import type { Card, Player } from '@splitz/shared';
import { Icon, buttonClasses } from '../../components';
import { useI18n } from '../../i18n';
import { CardTray } from './CardTray';
import type { GameController } from './useGameController';
import { floorTurnsLeft } from './viewModel';

/** The parts of a game controller the panel reads, so a local and an online controller can both drive it. */
export type ModifierPanelController = Pick<
  GameController,
  'match' | 'view' | 'viewer' | 'interaction' | 'canAct' | 'cardsAvailable' | 'pressCard' | 'cancel' | 'lockIn' | 'revealSeat' | 'finishReveal'
>;

/** Props for `ModifierPanel`. */
export interface ModifierPanelProps {
  readonly controller: ModifierPanelController;
  /** How the screen refers to the opponent in a sentence (for the card count). */
  readonly opponentName: string;
}

/**
 * The modifier-specific area above the controls: the card tray for Power Cards, the countdown for
 * Shifting Floor, the lock-in bar for Secret Moves and a hint for Fog.
 * @param props - Component props.
 * @param props.controller - The game controller.
 * @param props.opponentName - How a sentence names the opponent.
 * @returns The panel element.
 */
export function ModifierPanel({ controller, opponentName }: ModifierPanelProps) {
  const { t } = useI18n();
  const { match, view, viewer, interaction, canAct } = controller;

  if (match.modifier === 'power-cards' && view.modifier === 'power-cards') {
    const held = view.state.cards[viewer];
    const other: Player = viewer === 'p1' ? 'p2' : 'p1';
    const left = Object.values(view.state.cards[other]).filter(Boolean).length;
    return (
      <div className="flex flex-col gap-gutter-xs">
        <CardTray
          held={held}
          playable={controller.cardsAvailable}
          armed={interaction.cardMode}
          doubleOn={(view.state.doubleActive || view.state.extraSplitDue) && view.state.game.current === viewer}
          onPress={(card: Card) => controller.pressCard(card)}
        />
        <p className="font-label text-label-sm text-on-surface-variant text-center">
          {t('game.cards.opponentLeft', { name: opponentName, n: left })}
        </p>
        {interaction.cardMode && (
          <button type="button" onClick={controller.cancel} className={buttonClasses('surface', 'min-h-[44px]')}>
            {t('game.cancel')}
          </button>
        )}
      </div>
    );
  }

  if (view.modifier === 'shifting-floor') {
    const left = floorTurnsLeft(view.state.game.turn);
    const marked = view.state.marks !== null;
    return (
      <div className="flex flex-col gap-gutter-xs bg-surface-container-lowest border-2 border-outline rounded p-gutter-sm shadow-lip-xs">
        <p className="font-title text-title-md flex items-center gap-gutter-xs" data-testid="floor-countdown">
          <Icon name="bolt" className="text-tertiary text-title-md" />
          {left === 1
            ? t('game.floor.countdownOne')
            : t('game.floor.countdown', { n: left, total: FLOOR_CONFIG.interval })}
        </p>
        <p className="font-label text-label-sm text-on-surface-variant">
          {marked ? t('game.floor.legend') : t('game.floor.noMarks')}
        </p>
      </div>
    );
  }

  if (match.modifier === 'secret-moves' && controller.revealSeat) {
    return (
      <button type="button" onClick={controller.finishReveal} className={buttonClasses('primary', 'min-h-[52px] w-full')}>
        <Icon name="swap_horiz" className="text-title-md" />
        <span>{t('game.reveal.pass')}</span>
      </button>
    );
  }

  if (match.modifier === 'secret-moves') {
    const mine = match.state.pending[viewer] !== null;
    return (
      <div className="grid grid-cols-[1fr_auto] gap-gutter-sm">
        <button
          type="button"
          disabled={!canAct || !interaction.choice}
          onClick={controller.lockIn}
          className={buttonClasses('primary', 'min-h-[52px]')}
        >
          <Icon name="lock" className="text-title-md" />
          <span>{mine ? t('game.secret.locked') : t('game.secret.lockIn')}</span>
        </button>
        <button
          type="button"
          disabled={!canAct || (!interaction.choice && !interaction.selected)}
          onClick={controller.cancel}
          className={buttonClasses('surface', 'min-h-[52px]')}
        >
          {t('game.cancel')}
        </button>
      </div>
    );
  }

  const regular = match.modifier === 'none';
  return (
    <div className="bg-surface-container-lowest border-2 border-outline rounded p-gutter-sm shadow-lip-xs flex items-center gap-gutter-sm">
      <Icon name={regular ? 'sports_esports' : 'cloud'} className="text-tertiary text-title-md" />
      <p className="font-label text-label-sm text-on-surface-variant">{regular ? t('game.none.hint') : t('game.fog.hint')}</p>
    </div>
  );
}
