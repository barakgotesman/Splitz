import { useEffect } from 'react';
import type { ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Icon, PageFrame, SoundToggle, buttonClasses } from '../../components';
import { useI18n } from '../../i18n';
import { useSoundSetting } from '../home/useSoundSetting';
import { BlobIcon } from './BlobIcon';
import { BoardPreview } from './BoardPreview';
import {
  BLOB_IDS,
  BLOB_KEYS,
  BOARD_IDS,
  BOARD_KEYS,
  DIFFICULTIES,
  DIFFICULTY_KEYS,
  MODIFIER_IDS,
  MODIFIER_KEYS,
  RANDOM,
} from './config';
import type { BoardChoice, ModifierChoice } from './config';
import { useCpuSetup } from './useCpuSetup';

const CHOICE_BASE =
  'border-2 border-outline cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary';
const UNSELECTED = 'bg-surface-container-lowest text-on-surface hover:bg-surface-container-high';

/**
 * A numbered section with a heading that labels its group of choices.
 * @param props - Component props.
 * @param props.id - Element id used for the accessible label.
 * @param props.title - Translated heading.
 * @param props.children - The choices.
 * @returns The section element.
 */
function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="flex flex-col gap-gutter-sm">
      <h2 id={id} className="font-title text-title-md text-on-surface">
        {title}
      </h2>
      {children}
    </section>
  );
}

/**
 * The vs-computer setup screen: blob, difficulty, board and modifier, then Start.
 * The screen only collects choices; random picks are resolved by the Game screen.
 * @returns The screen element.
 */
export function SetupCpuScreen() {
  const { t } = useI18n();
  const navigate = useNavigate();
  const { soundOn, toggleSound } = useSoundSetting();
  const { choices, update, commit } = useCpuSetup();

  useEffect(() => {
    document.title = t('setup.pageTitle');
  }, [t]);

  /**
   * Remembers the choices and opens the Game screen with them.
   * @returns Nothing.
   */
  function start(): void {
    navigate('/game', { state: commit() });
  }

  const boardChoices: readonly BoardChoice[] = [...BOARD_IDS, RANDOM];
  const modifierChoices: readonly ModifierChoice[] = [RANDOM, ...MODIFIER_IDS];

  return (
    <PageFrame className="gap-gutter-lg">
      <header className="flex items-center justify-between gap-gutter-sm">
        <Link
          to="/"
          aria-label={t('setup.backHome')}
          className="min-h-[44px] min-w-[44px] p-gutter-sm bg-surface-container-lowest text-on-surface border-2 border-outline rounded shadow-lip-sm hover:bg-surface-container-high active:translate-y-[2px] active:shadow-lip-xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary inline-flex items-center justify-center"
        >
          <Icon name="arrow_back" className="rtl:scale-x-[-1]" />
        </Link>
        <h1 className="font-headline text-headline-md text-tertiary text-center">{t('setup.cpu.title')}</h1>
        <SoundToggle soundOn={soundOn} onToggle={toggleSound} />
      </header>

      <main className="flex flex-col gap-gutter-lg flex-1">
        <Section id="setup-blob" title={t('setup.blob.heading')}>
          <div className="grid grid-cols-2 gap-gutter-sm">
            {BLOB_IDS.map((blob) => {
              const selected = choices.blob === blob;
              return (
                <button
                  key={blob}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => update({ blob })}
                  className={`${CHOICE_BASE} min-h-[88px] p-gutter-sm rounded-md shadow-lip flex items-center gap-gutter-sm text-start ${selected ? 'bg-primary text-on-primary' : UNSELECTED}`}
                >
                  <BlobIcon blob={blob} />
                  <span className="flex flex-col">
                    <span className="font-title text-title-md">{t(BLOB_KEYS[blob].name)}</span>
                    <span className={`font-label text-label-sm ${selected ? '' : 'text-on-surface-variant'}`}>
                      {t(BLOB_KEYS[blob].tagline)}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </Section>

        <Section id="setup-difficulty" title={t('setup.difficulty.heading')}>
          <div className="grid grid-cols-3 gap-gutter-sm">
            {DIFFICULTIES.map((difficulty) => {
              const selected = choices.difficulty === difficulty;
              return (
                <button
                  key={difficulty}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => update({ difficulty })}
                  className={`${CHOICE_BASE} min-h-[44px] px-gutter-sm py-gutter-sm rounded shadow-lip-xs font-label text-label-lg ${selected ? 'bg-tertiary-container text-on-tertiary-container' : UNSELECTED}`}
                >
                  {t(DIFFICULTY_KEYS[difficulty])}
                </button>
              );
            })}
          </div>
        </Section>

        <Section id="setup-board" title={t('setup.board.heading')}>
          <div className="grid grid-cols-3 gap-gutter-sm">
            {boardChoices.map((board) => {
              const selected = choices.board === board;
              const style = selected ? 'bg-primary text-on-primary' : board === RANDOM ? 'bg-surface-container text-on-surface' : UNSELECTED;
              return (
                <button
                  key={board}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => update({ board })}
                  className={`${CHOICE_BASE} min-h-[76px] p-gutter-sm rounded shadow-lip-sm flex flex-col items-center justify-center gap-gutter-xs ${style}`}
                >
                  {board === RANDOM ? <Icon name="shuffle" className="text-tertiary" /> : <BoardPreview board={board} />}
                  <span className="font-label text-label-sm text-center">{t(BOARD_KEYS[board])}</span>
                </button>
              );
            })}
          </div>
        </Section>

        <Section id="setup-modifier" title={t('setup.modifier.heading')}>
          <div className="flex flex-wrap gap-gutter-sm">
            {modifierChoices.map((modifier) => {
              const selected = choices.modifier === modifier;
              return (
                <button
                  key={modifier}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => update({ modifier })}
                  className={`${CHOICE_BASE} min-h-[44px] px-gutter-md py-gutter-sm rounded shadow-lip-xs inline-flex items-center gap-gutter-xs font-label text-label-sm ${selected ? 'bg-tertiary-container text-on-tertiary-container' : UNSELECTED}`}
                >
                  {modifier === RANDOM && <Icon name="casino" className="text-title-md" />}
                  <span>{t(MODIFIER_KEYS[modifier])}</span>
                </button>
              );
            })}
          </div>
        </Section>
      </main>

      <footer className="pt-gutter-sm">
        <button type="button" onClick={start} className={buttonClasses('primary', 'min-h-[52px] w-full')}>
          <span>{t('setup.start')}</span>
          <Icon name="play_arrow" className="rtl:scale-x-[-1]" />
        </button>
      </footer>
    </PageFrame>
  );
}
