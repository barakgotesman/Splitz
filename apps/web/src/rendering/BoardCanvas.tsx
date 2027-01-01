import { useEffect, useRef, useState } from 'react';
import type { KeyboardEvent, MouseEvent, ReactNode } from 'react';
import { createBoardRenderer } from './boardRenderer';
import type { BoardRenderer } from './boardRenderer';
import { coordOfIndex, hitTestCell, moveCursor } from './hitTest';
import type { BoardScene, CellCoord } from './types';

/** Props for `BoardCanvas`. */
export interface BoardCanvasProps {
  /** What to draw. */
  readonly scene: BoardScene;
  /** Called with the square the player tapped (or chose with the keyboard). The canvas decides nothing else. */
  readonly onCellTap: (at: CellCoord) => void;
  /** Accessible name of the board. */
  readonly label: string;
  /** Accessible description of a square, read out when the keyboard cursor reaches it. */
  readonly describeCell: (at: CellCoord) => string;
  /** Shown instead of the board when WebGL is not available. */
  readonly fallback: ReactNode;
}

/**
 * The game board: a three.js canvas that reports taps and supports the keyboard (arrow keys move a
 * cursor, Enter or Space taps). The board is always left-to-right so both languages see the same
 * squares. It owns its WebGL resources and frees them on unmount.
 * @param props - Component props.
 * @param props.scene - What to draw.
 * @param props.onCellTap - Called with the tapped square.
 * @param props.label - Accessible name.
 * @param props.describeCell - Describes a square for screen readers.
 * @param props.fallback - Shown when WebGL is missing.
 * @returns The board element.
 */
export function BoardCanvas({ scene, onCellTap, label, describeCell, fallback }: BoardCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rendererRef = useRef<BoardRenderer | null>(null);
  const [failed, setFailed] = useState(false);
  const [cursor, setCursor] = useState<number | null>(null);
  const sceneRef = useRef<BoardScene>(scene);
  const shown: BoardScene = cursor === null ? scene : { ...scene, cursor };
  sceneRef.current = shown;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    let renderer: BoardRenderer;
    try {
      const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
      renderer = createBoardRenderer(canvas, { reducedMotion });
    } catch (error) {
      console.error('Board renderer failed to start', error);
      setFailed(true);
      return undefined;
    }
    rendererRef.current = renderer;
    renderer.update(sceneRef.current);
    const observer = new ResizeObserver(() => renderer.resize());
    observer.observe(canvas);
    return () => {
      observer.disconnect();
      renderer.dispose();
      rendererRef.current = null;
    };
  }, []);

  useEffect(() => {
    rendererRef.current?.update(shown);
  });

  /**
   * Turns a click into a square using the pure hit test.
   * @param event - The click.
   * @returns Nothing.
   */
  function handleClick(event: MouseEvent<HTMLCanvasElement>): void {
    const rect = event.currentTarget.getBoundingClientRect();
    const at = hitTestCell(event.clientX - rect.left, event.clientY - rect.top, rect.width, rect.height);
    if (at) {
      setCursor(null);
      onCellTap(at);
    }
  }

  /**
   * Keyboard control: arrows move the cursor, Enter or Space taps the square under it.
   * @param event - The key press.
   * @returns Nothing.
   */
  function handleKeyDown(event: KeyboardEvent<HTMLCanvasElement>): void {
    if (event.key.startsWith('Arrow')) {
      event.preventDefault();
      setCursor((prev) => moveCursor(prev ?? 0, prev === null ? '' : event.key));
      return;
    }
    if ((event.key === 'Enter' || event.key === ' ') && cursor !== null) {
      event.preventDefault();
      onCellTap(coordOfIndex(cursor));
    }
  }

  if (failed) return <div className="p-gutter-lg text-center font-body text-body-md">{fallback}</div>;

  return (
    <div dir="ltr" className="w-full aspect-square relative">
      <canvas
        ref={canvasRef}
        role="application"
        aria-label={label}
        tabIndex={0}
        onClick={handleClick}
        onKeyDown={handleKeyDown}
        onBlur={() => setCursor(null)}
        data-testid="board-canvas"
        className="block w-full h-full touch-manipulation cursor-pointer outline-offset-2 focus-visible:outline-2 focus-visible:outline-primary"
      />
      <span className="sr-only" role="status" aria-live="polite">
        {cursor === null ? '' : describeCell(coordOfIndex(cursor))}
      </span>
    </div>
  );
}
