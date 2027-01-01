import { useRef } from 'react';
import type { KeyboardEvent } from 'react';
import { useI18n } from '../../i18n';
import type { TranslationKey } from '../../i18n';
import { nextTabIndex } from './tabNavigation';
import type { JoinMode } from './useJoinForm';

/** The two modes, in display order, with the locale key of each tab's label. */
const TABS: readonly { readonly mode: JoinMode; readonly labelKey: TranslationKey }[] = [
  { mode: 'join', labelKey: 'join.tab.join' },
  { mode: 'host', labelKey: 'join.tab.host' },
];

/** Props for `ModeTabs`. */
export interface ModeTabsProps {
  readonly mode: JoinMode;
  readonly onChange: (mode: JoinMode) => void;
  /** Prefix for the tab and panel ids, so the panel can point back at its tab. */
  readonly idBase: string;
}

/**
 * A two-option segmented control (ARIA tabs) for choosing between joining and hosting. One tab is
 * in the tab order; arrow keys, Home and End move between tabs and select them.
 * @param props - Component props.
 * @param props.mode - The selected mode.
 * @param props.onChange - Called with the newly selected mode.
 * @param props.idBase - Id prefix shared with the tab panel.
 * @returns The tab list element.
 */
export function ModeTabs({ mode, onChange, idBase }: ModeTabsProps) {
  const { t } = useI18n();
  const refs = useRef<(HTMLButtonElement | null)[]>([]);

  /**
   * Moves selection and focus on an arrow, Home or End key.
   * @param event - The key event on a tab.
   * @param index - Index of the tab that has focus.
   * @returns Nothing.
   */
  function onKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number): void {
    const rtl = document.documentElement.dir === 'rtl';
    const next = nextTabIndex(event.key, index, TABS.length, rtl);
    const target = next === null ? undefined : TABS[next];
    if (next === null || !target) return;
    event.preventDefault();
    onChange(target.mode);
    refs.current[next]?.focus();
  }

  return (
    <div
      role="tablist"
      aria-label={t('join.tabs.label')}
      className="grid grid-cols-2 gap-gutter-xs p-gutter-xs bg-surface-dim border-2 border-outline rounded-lg"
    >
      {TABS.map(({ mode: tabMode, labelKey }, index) => {
        const selected = tabMode === mode;
        return (
          <button
            key={tabMode}
            ref={(node) => {
              refs.current[index] = node;
            }}
            id={`${idBase}-tab-${tabMode}`}
            type="button"
            role="tab"
            aria-selected={selected}
            aria-controls={`${idBase}-panel`}
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(tabMode)}
            onKeyDown={(event) => onKeyDown(event, index)}
            className={
              'min-h-[48px] px-gutter-sm py-gutter-xs rounded font-label text-label-lg cursor-pointer ' +
              'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ' +
              (selected
                ? 'bg-primary text-on-primary border-2 border-outline shadow-lip-sm'
                : 'text-on-surface-variant border-2 border-transparent hover:bg-surface-container-high')
            }
          >
            {t(labelKey)}
          </button>
        );
      })}
    </div>
  );
}
