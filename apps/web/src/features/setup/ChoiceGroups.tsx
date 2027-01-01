import type { ReactNode } from 'react';
import { BlobIcon, Icon, IdleBob } from '../../components';
import { useI18n } from '../../i18n';
import { BoardPreview } from './BoardPreview';
import { BLOB_IDS, BLOB_KEYS, BOARD_IDS, BOARD_KEYS, MODIFIER_IDS, MODIFIER_KEYS, RANDOM } from './config';
import type { BlobId, BoardChoice, ModifierChoice } from './config';

/** Classes shared by every choice button. */
export const CHOICE_BASE =
  'border-2 border-outline cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary';
/** Look of a choice that is not selected. */
export const UNSELECTED = 'bg-surface-container-lowest text-on-surface hover:bg-surface-container-high';

/**
 * A section with a heading that labels its group of choices.
 * @param props - Component props.
 * @param props.id - Element id used for the accessible label.
 * @param props.title - Translated heading.
 * @param props.children - The choices.
 * @returns The section element.
 */
export function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="flex flex-col gap-gutter-sm">
      <h2 id={id} className="font-title text-title-md text-on-surface">
        {title}
      </h2>
      {children}
    </section>
  );
}

/** Props for `BlobPicker`. */
export interface BlobPickerProps {
  readonly value: BlobId;
  readonly onChange: (blob: BlobId) => void;
  /** `cards` is the big 2x2 grid of the vs-computer setup, `compact` a single row of icons. */
  readonly variant?: 'cards' | 'compact';
  /** Blobs that cannot be picked, each with the accessible text that explains why. */
  readonly disabled?: Readonly<Partial<Record<BlobId, string>>>;
  /** Accessible names by blob; defaults to the blob's name. */
  readonly labels?: Readonly<Partial<Record<BlobId, string>>>;
  /** Tailwind classes for the selected state in the compact variant (each player has a color). */
  readonly accentClass?: string;
}

/**
 * The blob picker: one button per blob, the chosen one marked. Used by both setup screens.
 * @param props - Component props.
 * @param props.value - The chosen blob.
 * @param props.onChange - Called with the blob the player taps.
 * @param props.variant - Layout of the picker.
 * @param props.disabled - Blobs that cannot be picked, with the reason.
 * @param props.labels - Accessible names by blob.
 * @param props.accentClass - Selected-state classes of the compact variant.
 * @returns The grid element.
 */
export function BlobPicker({
  value,
  onChange,
  variant = 'cards',
  disabled = {},
  labels = {},
  accentClass = 'bg-primary text-on-primary',
}: BlobPickerProps) {
  const { t } = useI18n();
  const compact = variant === 'compact';
  return (
    <div className={compact ? 'grid grid-cols-4 gap-gutter-xs' : 'grid grid-cols-2 gap-gutter-sm'}>
      {BLOB_IDS.map((blob) => {
        const selected = value === blob;
        const reason = disabled[blob];
        const name = t(BLOB_KEYS[blob].name);
        if (compact) {
          return (
            <button
              key={blob}
              type="button"
              data-stagger
              aria-pressed={selected}
              aria-label={reason ?? labels[blob] ?? name}
              disabled={reason !== undefined}
              onClick={() => onChange(blob)}
              className={`border-2 rounded min-h-[48px] flex items-center justify-center ${
                reason !== undefined
                  ? 'bg-surface-dim text-on-surface-variant border-outline-variant opacity-40 cursor-not-allowed'
                  : `${CHOICE_BASE} ${selected ? accentClass : 'bg-surface-dim text-on-surface hover:bg-surface-container-high'}`
              }`}
            >
              <BlobIcon blob={blob} size={28} />
            </button>
          );
        }
        return (
          <button
            key={blob}
            type="button"
            data-stagger
            aria-pressed={selected}
            onClick={() => onChange(blob)}
            className={`${CHOICE_BASE} min-h-[88px] p-gutter-sm rounded-md shadow-lip flex items-center gap-gutter-sm text-start ${selected ? accentClass : UNSELECTED}`}
          >
            <IdleBob phase={BLOB_IDS.indexOf(blob) * 0.12}>
              <BlobIcon blob={blob} />
            </IdleBob>
            <span className="flex flex-col">
              <span className="font-title text-title-md">{name}</span>
              <span className={`font-label text-label-sm ${selected ? '' : 'text-on-surface-variant'}`}>
                {t(BLOB_KEYS[blob].tagline)}
              </span>
            </span>
          </button>
        );
      })}
    </div>
  );
}

/** Props for `BoardGrid`. */
export interface BoardGridProps {
  readonly value: BoardChoice;
  readonly onChange: (board: BoardChoice) => void;
}

/**
 * The board picker: the five layouts and Random.
 * @param props - Component props.
 * @param props.value - The chosen board.
 * @param props.onChange - Called with the board the player taps.
 * @returns The grid element.
 */
export function BoardGrid({ value, onChange }: BoardGridProps) {
  const { t } = useI18n();
  const boardChoices: readonly BoardChoice[] = [...BOARD_IDS, RANDOM];
  return (
    <div className="grid grid-cols-3 gap-gutter-sm">
      {boardChoices.map((board) => {
        const selected = value === board;
        const style = selected ? 'bg-primary text-on-primary' : board === RANDOM ? 'bg-surface-container text-on-surface' : UNSELECTED;
        return (
          <button
            key={board}
            type="button"
            data-stagger
            aria-pressed={selected}
            onClick={() => onChange(board)}
            className={`${CHOICE_BASE} min-h-[76px] p-gutter-sm rounded shadow-lip-sm flex flex-col items-center justify-center gap-gutter-xs ${style}`}
          >
            {board === RANDOM ? <Icon name="shuffle" className="text-tertiary" /> : <BoardPreview board={board} />}
            <span className="font-label text-label-sm text-center">{t(BOARD_KEYS[board])}</span>
          </button>
        );
      })}
    </div>
  );
}

/** Props for `ModifierChips`. */
export interface ModifierChipsProps {
  readonly value: ModifierChoice;
  readonly onChange: (modifier: ModifierChoice) => void;
}

/**
 * The special-rule picker: Random, the regular game and the four modifiers, as chips.
 * @param props - Component props.
 * @param props.value - The chosen modifier.
 * @param props.onChange - Called with the modifier the player taps.
 * @returns The chips element.
 */
export function ModifierChips({ value, onChange }: ModifierChipsProps) {
  const { t } = useI18n();
  const modifierChoices: readonly ModifierChoice[] = [RANDOM, ...MODIFIER_IDS];
  return (
    <div className="flex flex-wrap gap-gutter-sm">
      {modifierChoices.map((modifier) => {
        const selected = value === modifier;
        return (
          <button
            key={modifier}
            type="button"
            data-stagger
            aria-pressed={selected}
            onClick={() => onChange(modifier)}
            className={`${CHOICE_BASE} min-h-[44px] px-gutter-md py-gutter-sm rounded shadow-lip-xs inline-flex items-center gap-gutter-xs font-label text-label-sm ${selected ? 'bg-tertiary-container text-on-tertiary-container' : UNSELECTED}`}
          >
            {modifier === RANDOM && <Icon name="casino" className="text-title-md" />}
            <span>{t(MODIFIER_KEYS[modifier])}</span>
          </button>
        );
      })}
    </div>
  );
}
