import { useEffect, useRef } from 'react';
import type { KeyboardEvent } from 'react';
import { buttonClasses } from '../../components';
import { useDialogEntrance } from '../../motion';

/** Props for `ClearDialog`. */
export interface ClearDialogProps {
  readonly title: string;
  readonly body: string;
  readonly confirmLabel: string;
  readonly cancelLabel: string;
  readonly onConfirm: () => void;
  readonly onCancel: () => void;
}

/**
 * Modal confirmation for clearing results. Focus starts on the safe choice (cancel), Tab cycles
 * between the two buttons, Escape cancels, and focus returns to the opener when it closes.
 * @param props - Component props.
 * @param props.title - Heading.
 * @param props.body - Explanation.
 * @param props.confirmLabel - Text of the confirm button.
 * @param props.cancelLabel - Text of the cancel button.
 * @param props.onConfirm - Called on confirm.
 * @param props.onCancel - Called on cancel or Escape.
 * @returns The dialog element.
 */
export function ClearDialog({ title, body, confirmLabel, cancelLabel, onConfirm, onCancel }: ClearDialogProps) {
  const cancelRef = useRef<HTMLButtonElement | null>(null);
  const confirmRef = useRef<HTMLButtonElement | null>(null);
  const backdropRef = useRef<HTMLDivElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);
  useDialogEntrance(backdropRef, panelRef);

  useEffect(() => {
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    cancelRef.current?.focus();
    // Give focus back to what opened the dialog, if it is still on the page.
    return () => {
      if (opener?.isConnected) opener.focus();
    };
  }, []);

  /**
   * Handles Escape and keeps Tab inside the two buttons (a simple focus trap).
   * @param event - The key event.
   * @returns Nothing.
   */
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
    if (event.key === 'Escape') {
      event.stopPropagation();
      onCancel();
      return;
    }
    if (event.key !== 'Tab') return;
    const first = cancelRef.current;
    const last = confirmRef.current;
    if (!first || !last) return;
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  };

  return (
    <div ref={backdropRef} className="fixed inset-0 z-40 flex items-center justify-center bg-inverse-surface/60 px-page-margin" onKeyDown={onKeyDown}>
      <div
        ref={panelRef}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="clear-title"
        aria-describedby="clear-body"
        className="w-full max-w-[360px] bg-surface-container-lowest border-2 border-outline rounded-lg shadow-lip p-gutter-lg flex flex-col gap-gutter-md"
      >
        <h2 id="clear-title" className="font-headline text-headline-lg-mobile text-secondary">
          {title}
        </h2>
        <p id="clear-body" className="font-body text-body-md text-on-surface">
          {body}
        </p>
        <div className="grid grid-cols-2 gap-gutter-sm">
          <button ref={cancelRef} type="button" onClick={onCancel} className={buttonClasses('surface', 'min-h-[48px]')}>
            {cancelLabel}
          </button>
          <button ref={confirmRef} type="button" onClick={onConfirm} className={buttonClasses('secondary', 'min-h-[48px]')}>
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
