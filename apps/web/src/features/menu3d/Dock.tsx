import { useRef } from 'react';
import type { KeyboardEvent } from 'react';
import { Icon } from '../../components';
import { useI18n } from '../../i18n';
import { useStagger } from '../../motion';
import type { MachineId } from '../../rendering/room';
import { DESTINATION_LIST } from './destinations';
import { dockTarget } from './dockKeys';

/** Props for `Dock`. */
export interface DockProps {
  /** The machine that is focused or selected (its button is lit). */
  readonly selected: MachineId | null;
  /** Called when a button gets keyboard focus or the pointer (turns the camera to face that machine). */
  readonly onFocusMachine: (machine: MachineId | null) => void;
  /** Called when a button is pressed: fly to that machine. */
  readonly onOpen: (machine: MachineId) => void;
}

const BUTTON =
  'relative flex min-h-[56px] min-w-[44px] flex-1 flex-col items-center justify-center gap-[2px] rounded border-2 px-gutter-xs py-gutter-xs font-label text-label-sm cursor-pointer transition-transform active:translate-y-[2px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-phosphor-mint';

/**
 * The bottom dock: one button per machine, each with an icon and a short label. It is the
 * touch-friendly way to pick a machine (one thumb, no aiming at a 3D cabinet) and the accessible
 * menu of the room. Arrow keys move between the buttons, Enter or Space opens the machine.
 * @param props - Component props.
 * @param props.selected - The machine that is lit.
 * @param props.onFocusMachine - Focus and pointer callback.
 * @param props.onOpen - Press callback.
 * @returns The toolbar element.
 */
export function Dock({ selected, onFocusMachine, onOpen }: DockProps) {
  const { t, dir } = useI18n();
  const refs = useRef(new Map<MachineId, HTMLButtonElement>());
  const rootRef = useRef<HTMLDivElement | null>(null);
  // A small entrance for the overlay buttons only; the 3D scene behind them is not touched.
  useStagger(rootRef, 'button');

  /**
   * Moves focus with the arrow keys, Home and End.
   * @param event - The key press on a dock button.
   * @param machine - The button it happened on.
   * @returns Nothing.
   */
  function onKeyDown(event: KeyboardEvent<HTMLButtonElement>, machine: MachineId): void {
    const next = dockTarget(event.key, machine, dir);
    if (!next) return;
    event.preventDefault();
    refs.current.get(next)?.focus();
  }

  return (
    <div ref={rootRef} role="toolbar" aria-label={t('room.dock.label')} className="pointer-events-auto flex w-full max-w-[560px] items-stretch gap-gutter-xs" data-testid="room-dock">
      {DESTINATION_LIST.map((destination) => {
        const lit = selected === destination.machine;
        return (
          <button
            key={destination.machine}
            ref={(node) => {
              if (node) refs.current.set(destination.machine, node);
              else refs.current.delete(destination.machine);
            }}
            type="button"
            aria-label={t(destination.menuKey)}
            data-machine={destination.machine}
            onClick={() => onOpen(destination.machine)}
            onFocus={() => onFocusMachine(destination.machine)}
            onBlur={() => onFocusMachine(null)}
            onKeyDown={(event) => onKeyDown(event, destination.machine)}
            className={`${BUTTON} ${lit ? 'border-phosphor-mint bg-ink text-phosphor-mint shadow-lip-sm' : 'border-outline bg-ink/85 text-inverse-on-surface hover:border-phosphor-mint'}`}
          >
            <Icon name={destination.icon} className={lit ? 'text-phosphor-mint' : ''} />
            <span aria-hidden="true" className="max-w-full truncate leading-none">
              {t(destination.dockKey)}
            </span>
          </button>
        );
      })}
    </div>
  );
}
