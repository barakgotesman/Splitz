import { useEffect, useRef } from 'react';
import { BlobIcon, Icon, buttonClasses } from '../../components';
import { useDialogEntrance } from '../../motion';
import { useI18n } from '../../i18n';
import type { BlobId } from '../../storage';
import type { SeatLabels } from './labels';

/** Props for `HandoverOverlay`. */
export interface HandoverOverlayProps {
  /** The player who must take the device. */
  readonly labels: SeatLabels;
  readonly blob: BlobId;
  readonly onReady: () => void;
}

/**
 * The "pass the device" screen for same-device Secret Moves and Fog. It covers the whole screen, so
 * the board of the previous player is never visible to the next one.
 * @param props - Component props.
 * @param props.labels - Labels of the player who takes the device.
 * @param props.blob - That player's blob.
 * @param props.onReady - Called when the player is ready.
 * @returns The overlay element.
 */
export function HandoverOverlay({ labels, blob, onReady }: HandoverOverlayProps) {
  const { t } = useI18n();
  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const backdropRef = useRef<HTMLDivElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);
  // The cover is opaque from the first frame: it hides the previous player's board, so only the panel animates.
  useDialogEntrance(backdropRef, panelRef, false);

  useEffect(() => {
    buttonRef.current?.focus();
  }, []);

  return (
    <div
      ref={backdropRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby="handover-title"
      className="fixed inset-0 z-30 bg-surface flex items-center justify-center px-page-margin"
    >
      <div ref={panelRef} className="w-full max-w-[360px] flex flex-col items-center gap-gutter-lg text-center">
        <Icon name="swap_horiz" className="text-tertiary text-[40px]" />
        <BlobIcon blob={blob} size={96} />
        <h1 id="handover-title" className="font-headline text-headline-lg text-tertiary">
          {t('game.handover.title')}
        </h1>
        <p className="font-body text-body-lg text-on-surface">
          {t('game.handover.body', { name: labels.sentence })}
        </p>
        <button ref={buttonRef} type="button" onClick={onReady} className={buttonClasses('primary', 'min-h-[52px] w-full')}>
          {t('game.handover.ready')}
        </button>
      </div>
    </div>
  );
}
