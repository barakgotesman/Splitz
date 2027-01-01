import { useI18n } from '../i18n';
import { Icon } from './Icon';

/** Props for `SoundToggle`. */
export interface SoundToggleProps {
  readonly soundOn: boolean;
  readonly onToggle: () => void;
}

/**
 * Icon button that mutes or unmutes sound.
 * @param props - Component props.
 * @param props.soundOn - Whether sound is currently on.
 * @param props.onToggle - Called when the button is pressed.
 * @returns The button element.
 */
export function SoundToggle({ soundOn, onToggle }: SoundToggleProps) {
  const { t } = useI18n();
  return (
    <button
      type="button"
      data-sfx="toggle"
      aria-label={t('sound.toggle')}
      aria-pressed={soundOn}
      onClick={onToggle}
      className="min-h-[44px] min-w-[44px] p-gutter-sm bg-surface-container-lowest text-on-surface border-2 border-outline rounded shadow-lip-sm hover:bg-surface-container-high active:translate-y-[2px] active:shadow-lip-xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary transition-transform duration-75 ease-out inline-flex items-center justify-center cursor-pointer"
    >
      <Icon name={soundOn ? 'volume_up' : 'volume_off'} />
    </button>
  );
}
