import { useEffect, useRef } from 'react';
import { buttonClasses } from '../../components';
import { useDialogEntrance } from '../../motion';

/** Props for `ConfirmDialog`. */
export interface ConfirmDialogProps {
  readonly title: string;
  readonly body: string;
  readonly confirmLabel: string;
  readonly cancelLabel: string;
  readonly onConfirm: () => void;
  readonly onCancel: () => void;
}

/**
 * A modal "are you sure" box. Focus starts on the safe choice (cancel), Escape cancels.
 * @param props - Component props.
 * @param props.title - Heading.
 * @param props.body - Explanation.
 * @param props.confirmLabel - Text of the confirm button.
 * @param props.cancelLabel - Text of the cancel button.
 * @param props.onConfirm - Called on confirm.
 * @param props.onCancel - Called on cancel.
 * @returns The dialog element.
 */
export function ConfirmDialog({ title, body, confirmLabel, cancelLabel, onConfirm, onCancel }: ConfirmDialogProps) {
  const cancelRef = useRef<HTMLButtonElement | null>(null);
  const backdropRef = useRef<HTMLDivElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);
  useDialogEntrance(backdropRef, panelRef);

  useEffect(() => {
    cancelRef.current?.focus();
  }, []);

  return (
    <div
      ref={backdropRef}
      className="fixed inset-0 z-40 flex items-center justify-center bg-inverse-surface/60 px-page-margin"
      onKeyDown={(event) => {
        if (event.key === 'Escape') onCancel();
      }}
    >
      <div
        ref={panelRef}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-title"
        aria-describedby="confirm-body"
        className="w-full max-w-[360px] bg-surface-container-lowest border-2 border-outline rounded-lg shadow-lip p-gutter-lg flex flex-col gap-gutter-md"
      >
        <h2 id="confirm-title" className="font-headline text-headline-lg-mobile text-tertiary">
          {title}
        </h2>
        <p id="confirm-body" className="font-body text-body-md text-on-surface">
          {body}
        </p>
        <div className="grid grid-cols-2 gap-gutter-sm">
          <button ref={cancelRef} type="button" onClick={onCancel} className={buttonClasses('primary')}>
            {cancelLabel}
          </button>
          <button type="button" onClick={onConfirm} className={buttonClasses('surface')}>
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
