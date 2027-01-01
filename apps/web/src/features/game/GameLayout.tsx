import type { ReactNode } from 'react';

/** Props for `GameLayout`. */
export interface GameLayoutProps {
  /** Score cards and the modifier chip. */
  readonly header: ReactNode;
  /** The one-line instruction above the board. */
  readonly status: ReactNode;
  /** The board frame; it is sized to the largest square that fits its area. */
  readonly board: ReactNode;
  /** Notices and errors under the board. */
  readonly notice: ReactNode;
  /** Card tray, action buttons and toggles. */
  readonly footer: ReactNode;
}

/**
 * The shared frame of the local and online Game screens. In portrait the parts stack and the board
 * takes all the height that is left. On a short landscape window (a phone on its side) the board
 * sits on the left as large as the height allows and the other parts form a side panel, so
 * nothing overlaps and nothing has to scroll.
 * @param props - Component props.
 * @param props.header - Score cards and the modifier chip.
 * @param props.status - The instruction line.
 * @param props.board - The board frame.
 * @param props.notice - Notices and errors.
 * @param props.footer - Cards and buttons.
 * @returns The layout element.
 */
export function GameLayout({ header, status, board, notice, footer }: GameLayoutProps) {
  return (
    <div className="game-layout mx-auto w-full max-w-[480px]">
      <header className="game-area-header flex flex-col gap-gutter-sm">{header}</header>
      <div className="game-area-status w-full min-h-[24px]" role="status" aria-live="polite">
        {status}
      </div>
      <main className="game-area-board">
        <div className="game-board-box">{board}</div>
      </main>
      <div className="game-area-notice w-full min-h-[40px] flex flex-col gap-gutter-xs" role="status" aria-live="polite">
        {notice}
      </div>
      <footer className="game-area-footer flex flex-col gap-gutter-sm">{footer}</footer>
    </div>
  );
}
