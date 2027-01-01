import { useEffect, useRef } from 'react';
import { createRoomRenderer } from './roomRenderer';
import type { MachineId, RoomLabels, RoomRenderer } from './types';

/** Props for `RoomCanvas`. */
export interface RoomCanvasProps {
  /** Strings to draw on the signs and screens. */
  readonly labels: RoomLabels;
  /** Text direction of the drawn text. The room never mirrors. */
  readonly dir: 'ltr' | 'rtl';
  /** True to skip idle sway, flicker and blinking. */
  readonly reducedMotion: boolean;
  /** Called with the machine a tap landed on. */
  readonly onPick: (machine: MachineId) => void;
  /** Called when the mouse moves over a machine, or away from all of them (null). */
  readonly onHover: (machine: MachineId | null) => void;
  /** Called while dragging: horizontal movement in CSS pixels and the canvas width, to look around. */
  readonly onDrag: (dxPx: number, widthPx: number) => void;
  /** Called when a drag is released, with its horizontal speed in CSS pixels per millisecond. */
  readonly onDragEnd: (velocityPxPerMs: number) => void;
  /** Called when the drawing aspect ratio changes. */
  readonly onAspect: (aspect: number) => void;
  /** Called once the renderer exists, and with null when it is gone. The owner drives it from there. */
  readonly onRenderer: (renderer: RoomRenderer | null) => void;
  /** Called if the renderer cannot start even with the reduced scene, with the error, so the owner can show a fallback. */
  readonly onFail: (error: unknown) => void;
  /** Called with a short note about something that happened to the renderer (a failed full build, a lost context), for diagnostics. */
  readonly onNote: (note: string) => void;
}

/**
 * The room canvas. It owns the WebGL renderer: it creates it on mount, keeps it sized and frees
 * every GPU resource on unmount. Mounting twice (React StrictMode) is safe because nothing
 * global is touched and the context is never force-lost.
 * @param props - Component props.
 * @param props.labels - Strings to draw.
 * @param props.dir - Text direction of the language.
 * @param props.reducedMotion - Skip idle motion.
 * @param props.onPick - Tap callback.
 * @param props.onHover - Hover callback.
 * @param props.onDrag - Drag callback.
 * @param props.onDragEnd - Drag release callback.
 * @param props.onAspect - Aspect callback.
 * @param props.onRenderer - Renderer handle callback.
 * @param props.onFail - Failure callback.
 * @param props.onNote - Diagnostics callback.
 * @returns The canvas element.
 */
export function RoomCanvas({ labels, dir, reducedMotion, onPick, onHover, onDrag, onDragEnd, onAspect, onRenderer, onFail, onNote }: RoomCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rendererRef = useRef<RoomRenderer | null>(null);
  // Latest values, read by the renderer callbacks without recreating it.
  const latest = useRef({ labels, dir, onPick, onHover, onDrag, onDragEnd, onAspect, onRenderer, onFail, onNote });
  latest.current = { labels, dir, onPick, onHover, onDrag, onDragEnd, onAspect, onRenderer, onFail, onNote };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    let renderer: RoomRenderer;
    let lostTimer = 0;
    /**
     * Builds the room with the given amount of scenery.
     * @param scene - 'full' or 'reduced'.
     * @returns The renderer.
     * @throws If building fails.
     */
    const build = (scene: 'full' | 'reduced'): RoomRenderer =>
      createRoomRenderer(canvas, {
        reducedMotion,
        scene,
        dir: latest.current.dir,
        labels: latest.current.labels,
        onPick: (machine) => latest.current.onPick(machine),
        onHover: (machine) => latest.current.onHover(machine),
        onDrag: (dx, width) => latest.current.onDrag(dx, width),
        onDragEnd: (velocity) => latest.current.onDragEnd(velocity),
        onAspect: (aspect) => latest.current.onAspect(aspect),
        onContext: (event) => {
          latest.current.onNote(`context ${event}`);
          window.clearTimeout(lostTimer);
          // A context that does not come back within a few seconds means the room cannot be shown.
          if (event === 'lost') lostTimer = window.setTimeout(() => latest.current.onFail(new Error('WebGL context lost and not restored')), 4000);
        },
      });
    try {
      try {
        renderer = build('full');
      } catch (error) {
        console.error('Room renderer failed, trying the reduced scene', error);
        latest.current.onNote(`full scene failed: ${error instanceof Error ? error.message : String(error)}`);
        renderer = build('reduced');
        latest.current.onNote('running the reduced scene');
      }
    } catch (error) {
      console.error('Room renderer failed to start', error);
      latest.current.onFail(error);
      return undefined;
    }
    rendererRef.current = renderer;
    latest.current.onRenderer(renderer);
    const observer = new ResizeObserver(() => renderer.resize());
    observer.observe(canvas);
    return () => {
      window.clearTimeout(lostTimer);
      observer.disconnect();
      latest.current.onRenderer(null);
      renderer.dispose();
      rendererRef.current = null;
    };
  }, [reducedMotion]);

  useEffect(() => {
    rendererRef.current?.setLabels(labels, dir);
  }, [labels, dir]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      data-testid="room-canvas"
      className="absolute inset-0 block size-full touch-none select-none"
    />
  );
}
