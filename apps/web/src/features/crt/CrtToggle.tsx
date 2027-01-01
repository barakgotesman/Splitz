import { Icon } from '../../components';
import { useI18n } from '../../i18n';
import { useCrtSetting } from './useCrtSetting';

/**
 * Icon button that turns the CRT screen effect on or off. Sized like the sound toggle.
 * @returns The button element.
 */
export function CrtToggle() {
  const { t } = useI18n();
  const { crtOn, toggleCrt } = useCrtSetting();
  return (
    <button
      type="button"
      data-sfx="toggle"
      aria-label={crtOn ? t('crt.toggleOn') : t('crt.toggleOff')}
      aria-pressed={crtOn}
      title={t('crt.description')}
      onClick={toggleCrt}
      className="min-h-[44px] min-w-[44px] p-gutter-sm bg-surface-container-lowest text-on-surface border-2 border-outline rounded shadow-lip-sm hover:bg-surface-container-high active:translate-y-[2px] active:shadow-lip-xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary transition-transform duration-75 ease-out inline-flex items-center justify-center cursor-pointer"
    >
      <Icon name={crtOn ? 'tv' : 'tv_off'} />
    </button>
  );
}
