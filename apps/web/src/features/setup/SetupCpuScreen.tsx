import { useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Icon, PageFrame, SoundToggle, buttonClasses } from '../../components';
import { useI18n } from '../../i18n';
import { CrtToggle } from '../crt';
import { useSoundSetting } from '../home/useSoundSetting';
import { BlobPicker, BoardGrid, CHOICE_BASE, ModifierChips, Section, UNSELECTED } from './ChoiceGroups';
import { DIFFICULTIES, DIFFICULTY_KEYS } from './config';
import { useCpuSetup } from './useCpuSetup';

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
        <h1 className="font-headline text-headline-md text-tertiary text-center">{t('setup.cpu.title')}</h1>
        <div className="flex items-center gap-gutter-xs">
          <CrtToggle />
          <SoundToggle soundOn={soundOn} onToggle={toggleSound} />
        </div>
      </header>

      <main className="flex flex-col gap-gutter-lg flex-1">
        <Section id="setup-blob" title={t('setup.blob.heading')}>
          <BlobPicker value={choices.blob} onChange={(blob) => update({ blob })} />
        </Section>

        <Section id="setup-difficulty" title={t('setup.difficulty.heading')}>
          <div className="grid grid-cols-3 gap-gutter-sm">
            {DIFFICULTIES.map((difficulty) => {
              const selected = choices.difficulty === difficulty;
              return (
                <button
                  key={difficulty}
                  type="button"
                  data-stagger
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
          <BoardGrid value={choices.board} onChange={(board) => update({ board })} />
        </Section>

        <Section id="setup-modifier" title={t('setup.modifier.heading')}>
          <ModifierChips value={choices.modifier} onChange={(modifier) => update({ modifier })} />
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
