import { useEffect, useId } from 'react';
import type { Player } from '@splitz/shared';
import { Link, useNavigate } from 'react-router-dom';
import { Icon, PageFrame, SoundToggle, buttonClasses } from '../../components';
import { useI18n } from '../../i18n';
import { CrtToggle } from '../crt';
import { useSoundSetting } from '../home/useSoundSetting';
import { BlobPicker, BoardGrid, ModifierChips, Section } from './ChoiceGroups';
import { BLOB_KEYS } from './config';
import type { BlobId } from './config';
import { useTwoPlayerSetup } from './useTwoPlayerSetup';
import type { TwoPlayerSetupState } from './useTwoPlayerSetup';

/** Colors of each player's card, taken from the Stitch screen. */
const PLAYER_STYLE: Readonly<
  Record<Player, { card: string; tag: string; focus: string; selected: string; labelKey: 'setup2p.player1' | 'setup2p.player2' }>
> = {
  p1: {
    card: 'border-primary',
    tag: 'text-primary border-primary',
    focus: 'focus:border-primary focus-visible:outline-primary',
    selected: 'bg-primary text-on-primary',
    labelKey: 'setup2p.player1',
  },
  p2: {
    card: 'border-secondary',
    tag: 'text-secondary border-secondary',
    focus: 'focus:border-secondary focus-visible:outline-secondary',
    selected: 'bg-secondary text-on-secondary',
    labelKey: 'setup2p.player2',
  },
};

/** Props for `PlayerCard`. */
interface PlayerCardProps {
  readonly player: Player;
  readonly setup: TwoPlayerSetupState;
}

/**
 * One player's card: the name field and the blob row. The blob the other player holds is
 * disabled, with a label that says who holds it, so the two can never clash.
 * @param props - Component props.
 * @param props.player - Which player the card is for.
 * @param props.setup - The setup state.
 * @returns The card element.
 */
function PlayerCard({ player, setup }: PlayerCardProps) {
  const { t } = useI18n();
  const inputId = useId();
  const errorId = useId();
  const style = PLAYER_STYLE[player];
  const other: Player = player === 'p1' ? 'p2' : 'p1';
  const { choices, check } = setup;
  const invalid = setup.showErrors && check.names[player] === null;
  const playerName = t(style.labelKey);
  const otherName = t(PLAYER_STYLE[other].labelKey);
  /**
   * Translates a blob's name.
   * @param blob - The blob.
   * @returns Its name in the current language.
   */
  const blobName = (blob: BlobId): string => t(BLOB_KEYS[blob].name);

  const taken = choices.blobs[other];
  const disabled = { [taken]: t('setup2p.blobTaken', { blob: blobName(taken), player: otherName }) };
  const labels = Object.fromEntries(
    (Object.keys(BLOB_KEYS) as BlobId[]).map((blob) => [blob, t('setup2p.blobOption', { player: playerName, blob: blobName(blob) })]),
  );

  return (
    <section
      aria-label={playerName}
      data-stagger
      className={`bg-surface-container-lowest border-2 ${style.card} rounded-md p-gutter-md shadow-lip flex flex-col gap-gutter-sm`}
    >
      <div className="flex items-center justify-between">
        <span className={`px-gutter-sm py-gutter-xs bg-surface-container border rounded font-label text-label-sm ${style.tag}`}>
          {playerName}
        </span>
        <span className="font-label text-label-sm text-on-surface-variant">
          {t('setup2p.picked', { blob: blobName(choices.blobs[player]) })}
        </span>
      </div>
      <div className="flex flex-col gap-gutter-xs">
        <label htmlFor={inputId} className="font-label text-label-sm text-on-surface-variant">
          {t('setup2p.nameLabel')}
        </label>
        <input
          id={inputId}
          type="text"
          dir="auto"
          autoComplete="off"
          value={choices.names[player]}
          onChange={(event) => setup.setName(player, event.target.value)}
          aria-invalid={invalid}
          aria-describedby={invalid ? errorId : undefined}
          className={`min-h-[44px] px-gutter-md py-gutter-xs bg-surface-dim text-on-surface border-2 ${invalid ? 'border-error' : 'border-outline'} rounded font-body text-body-lg focus:ring-0 focus-visible:outline-2 focus-visible:outline-offset-2 ${style.focus}`}
        />
        {invalid && (
          <p id={errorId} role="alert" className="font-label text-label-sm text-error">
            {t('setup2p.nameError')}
          </p>
        )}
      </div>
      <BlobPicker
        variant="compact"
        value={choices.blobs[player]}
        onChange={(blob) => setup.setBlob(player, blob)}
        disabled={disabled}
        labels={labels}
        accentClass={style.selected}
      />
    </section>
  );
}

/**
 * The same-device setup screen: both names and blobs (which must differ), the board and the
 * special rule, then Start. Random picks are resolved by the Game screen when the match begins.
 * @returns The screen element.
 */
export function SetupTwoPlayerScreen() {
  const { t } = useI18n();
  const navigate = useNavigate();
  const { soundOn, toggleSound } = useSoundSetting();
  const setup = useTwoPlayerSetup();

  useEffect(() => {
    document.title = t('setup2p.pageTitle');
  }, [t]);

  /**
   * Opens the Game screen with the choices, or shows what is wrong with them.
   * @returns Nothing.
   */
  function start(): void {
    const config = setup.commit();
    if (config) navigate('/game', { state: config });
  }

  return (
    <PageFrame className="gap-gutter-lg">
      <header className="flex items-center justify-between gap-gutter-sm">
        <Link
          to="/"
          data-sfx="back"
          aria-label={t('setup.backHome')}
          className="min-h-[44px] min-w-[44px] p-gutter-sm bg-surface-container-lowest text-on-surface border-2 border-outline rounded shadow-lip-sm hover:bg-surface-container-high active:translate-y-[2px] active:shadow-lip-xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary inline-flex items-center justify-center"
        >
          <Icon name="arrow_back" className="rtl:scale-x-[-1]" />
        </Link>
        <h1 className="font-headline text-headline-md text-secondary text-center">{t('setup2p.title')}</h1>
        <div className="flex items-center gap-gutter-xs">
          <CrtToggle />
          <SoundToggle soundOn={soundOn} onToggle={toggleSound} />
        </div>
      </header>

      <main className="flex flex-col gap-gutter-lg flex-1">
        <PlayerCard player="p1" setup={setup} />
        <PlayerCard player="p2" setup={setup} />
        <p className="font-label text-label-sm text-on-surface-variant -mt-gutter-sm">{t('setup2p.clashNote')}</p>

        <Section id="setup2p-board" title={t('setup.board.heading')}>
          <BoardGrid value={setup.choices.board} onChange={setup.setBoard} />
        </Section>

        <Section id="setup2p-modifier" title={t('setup.modifier.heading')}>
          <ModifierChips value={setup.choices.modifier} onChange={setup.setModifier} />
        </Section>
      </main>

      <footer className="pt-gutter-sm">
        <button type="button" onClick={start} className={buttonClasses('primary', 'min-h-[52px] w-full')}>
          <span>{t('setup2p.start')}</span>
          <Icon name="play_arrow" className="rtl:scale-x-[-1]" />
        </button>
      </footer>
    </PageFrame>
  );
}
