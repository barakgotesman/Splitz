import type { RoomSettings } from '@splitz/shared';
import { Icon } from '../../components';
import { useI18n } from '../../i18n';
import { BoardGrid, ModifierChips, Section } from '../setup/ChoiceGroups';
import { BOARD_KEYS, MODIFIER_KEYS } from '../setup/config';

/** Props for `SettingsPanel`. */
export interface SettingsPanelProps {
  readonly settings: RoomSettings;
  /** Only the host can change the settings; everyone else sees them read-only. */
  readonly editable: boolean;
  readonly onChange: (patch: Partial<RoomSettings>) => void;
}

/**
 * The match settings, as in the Stitch lobby. The host picks the board and the special rule with
 * the same pickers as the Setup screens; the other player sees the current choice, updated live.
 * @param props - Component props.
 * @param props.settings - The settings to show.
 * @param props.editable - Whether the viewer is the host.
 * @param props.onChange - Called with the part the host changed.
 * @returns The settings section.
 */
export function SettingsPanel({ settings, editable, onChange }: SettingsPanelProps) {
  const { t } = useI18n();
  return (
    <section
      aria-labelledby="settings-title"
      data-testid="settings"
      data-stagger
      className="bg-surface-container-lowest border-2 border-outline rounded-md p-gutter-md shadow-lip-sm flex flex-col gap-gutter-md"
    >
      <div className="flex items-center justify-between gap-gutter-sm">
        <h2 id="settings-title" className="font-title text-title-md text-on-surface">
          {t('lobby.settings.title')}
        </h2>
        <span className="px-gutter-xs py-1 bg-surface-container text-tertiary border border-outline rounded font-label text-label-sm">
          {editable ? t('lobby.settings.hostOnly') : t('lobby.settings.setByHost')}
        </span>
      </div>

      {editable ? (
        <>
          <Section id="settings-board" title={t('lobby.settings.board')}>
            <BoardGrid value={settings.board} onChange={(board) => onChange({ board })} />
          </Section>
          <Section id="settings-modifier" title={t('lobby.settings.modifier')}>
            <ModifierChips value={settings.modifier} onChange={(modifier) => onChange({ modifier })} />
          </Section>
        </>
      ) : (
        <>
          <dl className="grid grid-cols-2 gap-gutter-sm">
            <div className="min-h-[44px] px-gutter-sm py-gutter-xs bg-surface-container border-2 border-outline rounded flex flex-col justify-center">
              <dt className="font-label text-label-sm text-on-surface-variant">{t('lobby.settings.board')}</dt>
              <dd data-testid="settings-board" className="font-title text-title-md">
                {t(BOARD_KEYS[settings.board])}
              </dd>
            </div>
            <div className="min-h-[44px] px-gutter-sm py-gutter-xs bg-surface-container border-2 border-outline rounded flex flex-col justify-center">
              <dt className="font-label text-label-sm text-on-surface-variant">{t('lobby.settings.modifier')}</dt>
              <dd data-testid="settings-modifier" className="font-title text-title-md">
                {t(MODIFIER_KEYS[settings.modifier])}
              </dd>
            </div>
          </dl>
          <p className="font-label text-label-sm text-on-surface-variant flex items-center gap-gutter-xs">
            <Icon name="lock" className="text-title-md" />
            {t('lobby.settings.guestNote')}
          </p>
        </>
      )}
    </section>
  );
}
