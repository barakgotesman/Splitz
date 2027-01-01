import { useCallback, useEffect, useMemo, useRef } from 'react';
import { MENU3D_CONFIG } from './config';
import { LOOK_REST, clampYaw, dragLook, dragToYaw, glideLook, horizontalFov, releaseLook, stepInertia } from './look';
import type { LookState } from './look';

/** What the look control needs from the room controller. */
export interface LookControlOptions {
  /** Current viewport width divided by height. */
  readonly getAspect: () => number;
  /** Puts the camera at the idle pose for this yaw. Called whenever the yaw changes. */
  readonly apply: (yaw: number) => void;
  /** True while the room is at rest (looking around only works then). */
  readonly isIdle: () => boolean;
}

/** The handles the room controller uses. */
export interface LookControl {
  /** The current yaw in radians. */
  readonly getYaw: () => number;
  /** Jumps to a yaw with no animation (and stops any fling or glance). */
  readonly setYaw: (yaw: number) => void;
  /** A finger or mouse drag moved by this much. */
  readonly drag: (dxPx: number, widthPx: number) => void;
  /** A drag was released at this speed (CSS pixels per millisecond). */
  readonly release: (velocityPxPerMs: number, widthPx: number) => void;
  /** Turns smoothly to face a yaw, or with null stops turning on its own. */
  readonly glanceTo: (yaw: number | null) => void;
}

/**
 * Looking around: drag turns the camera on the spot, a release keeps it turning with inertia, and
 * a glance turns it to face a machine. The maths is pure (look.ts); this hook only owns the state
 * and the animation frame loop, which runs only while something is still moving.
 * @param options - What it needs from the controller.
 * @returns The look handles.
 */
export function useLookControl(options: LookControlOptions): LookControl {
  const stateRef = useRef<LookState>(LOOK_REST);
  const targetRef = useRef<number | null>(null);
  const rafRef = useRef(0);
  const optionsRef = useRef(options);
  optionsRef.current = options;

  const stopLoop = useCallback((): void => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = 0;
  }, []);

  /**
   * Starts the frame loop if it is not running. It ends itself when the camera has settled.
   * @returns Nothing.
   */
  const startLoop = useCallback((): void => {
    if (rafRef.current) return;
    let last = performance.now();
    /**
     * One frame: a glance or a fling advances, the camera follows, and the loop stops when nothing moves.
     * @param now - Clock in milliseconds.
     * @returns Nothing.
     */
    const step = (now: number): void => {
      const dt = Math.min(64, now - last);
      last = now;
      const before = stateRef.current;
      const goal = targetRef.current;
      const next = goal === null ? stepInertia(before, dt) : glideLook(before, goal, dt);
      stateRef.current = next;
      if (next.yaw !== before.yaw) optionsRef.current.apply(next.yaw);
      const moving = goal === null ? next.velocity !== 0 : next.yaw !== clampYaw(goal);
      rafRef.current = moving && optionsRef.current.isIdle() ? requestAnimationFrame(step) : 0;
    };
    rafRef.current = requestAnimationFrame(step);
  }, []);

  useEffect(() => stopLoop, [stopLoop]);

  const setYaw = useCallback(
    (yaw: number): void => {
      stopLoop();
      targetRef.current = null;
      stateRef.current = { yaw, velocity: 0 };
      optionsRef.current.apply(yaw);
    },
    [stopLoop],
  );

  const drag = useCallback(
    (dxPx: number, widthPx: number): void => {
      if (!optionsRef.current.isIdle()) return;
      stopLoop();
      targetRef.current = null;
      const aspect = optionsRef.current.getAspect();
      stateRef.current = dragLook(stateRef.current, dragToYaw(dxPx, widthPx, horizontalFov(MENU3D_CONFIG.camera.idleFov, aspect)));
      optionsRef.current.apply(stateRef.current.yaw);
    },
    [stopLoop],
  );

  const release = useCallback(
    (velocityPxPerMs: number, widthPx: number): void => {
      if (!optionsRef.current.isIdle()) return;
      const aspect = optionsRef.current.getAspect();
      stateRef.current = releaseLook(stateRef.current, velocityPxPerMs, widthPx, horizontalFov(MENU3D_CONFIG.camera.idleFov, aspect));
      if (stateRef.current.velocity !== 0) startLoop();
    },
    [startLoop],
  );

  const glanceTo = useCallback(
    (yaw: number | null): void => {
      targetRef.current = yaw;
      if (yaw === null) {
        stateRef.current = { yaw: stateRef.current.yaw, velocity: 0 };
        stopLoop();
      } else startLoop();
    },
    [startLoop, stopLoop],
  );

  const getYaw = useCallback((): number => stateRef.current.yaw, []);

  // Stable identity: the controller lists this in effect dependencies, and a new object each render would restart them.
  return useMemo(() => ({ getYaw, setYaw, drag, release, glanceTo }), [getYaw, setYaw, drag, release, glanceTo]);
}
