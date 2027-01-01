import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { heroScreenTarget } from '../../rendering/room';
import type { CameraPose, MachineId, RoomRenderer } from '../../rendering/room';
import { bootStatus } from './boot';
import { loadBootAssets } from './bootLoader';
import { clamp01, easeInOutCubic, flightPose, idlePose, screenFillPose } from './cameraPath';
import { MENU3D_CONFIG } from './config';
import { INITIAL_FLOW, flowReducer } from './flow';
import type { FlowState } from './flow';
import { playSound, startRoomMix } from './roomAudio';
import type { RoomMix } from './roomAudio';

/** What the controller gives the screen component. */
export interface RoomController {
  /** The flow state. */
  readonly flow: FlowState;
  /** Loading bar fill during the boot, 0 to 1 (for the screen-reader status). */
  readonly bootProgress: number;
  /** The machine that was tapped but is not playable yet, for a short "coming soon" note. */
  readonly soon: MachineId | null;
  /** Hand this to the canvas: a tap landed on a machine. */
  readonly onPick: (machine: MachineId) => void;
  /** Hand this to the canvas: the drawing aspect changed. */
  readonly onAspect: (aspect: number) => void;
  /** Hand this to the canvas: the renderer appeared or went away. */
  readonly onRenderer: (renderer: RoomRenderer | null) => void;
  /** The Skip intro control. */
  readonly skip: () => void;
  /** Cancels the flow and returns to the doorway. */
  readonly back: () => void;
}

/**
 * Runs the menu: turns taps into the flight, drives the camera frame by frame, runs the real
 * boot (chunk and sound loading behind the CRT loading bar) and tells the screen when to
 * cross-fade to the real UI. The state machine and the camera maths are pure and live in
 * their own files; this hook only connects them to time, the renderer and the audio.
 * @param reducedMotion - True when the player asked for less motion: no flight, no waiting.
 * @returns The controller.
 */
export function useRoomController(reducedMotion: boolean): RoomController {
  const [flow, dispatch] = useReducer(flowReducer, INITIAL_FLOW);
  const [bootProgress, setBootProgress] = useState(0);
  const [soon, setSoon] = useState<MachineId | null>(null);
  const rendererRef = useRef<RoomRenderer | null>(null);
  const aspectRef = useRef(0.5);
  const mixRef = useRef<RoomMix | null>(null);
  const phaseRef = useRef(flow.phase);
  phaseRef.current = flow.phase;

  /**
   * Moves the camera and the listener together, so what you hear follows what you see.
   * @param pose - The camera pose.
   * @param sway - How much idle drift to add (0 to 1).
   * @returns Nothing.
   */
  const applyPose = useCallback((pose: CameraPose, sway: number): void => {
    rendererRef.current?.setPose(pose, sway);
    mixRef.current?.setListener(pose.position, pose.lookAt);
  }, []);

  /**
   * Puts the camera at its resting place for the current phase (idle or screen-filling).
   * @returns Nothing.
   */
  const settleCamera = useCallback((): void => {
    const phase = phaseRef.current;
    if (phase === 'idle') applyPose(idlePose(aspectRef.current), 1);
    else if (phase !== 'flying') applyPose(screenFillPose(heroScreenTarget(), aspectRef.current), 0);
  }, [applyPose]);

  const onRenderer = useCallback(
    (renderer: RoomRenderer | null): void => {
      rendererRef.current = renderer;
      if (renderer) {
        renderer.setScreen({ kind: 'attract' });
        settleCamera();
      }
    },
    [settleCamera],
  );

  const onAspect = useCallback(
    (aspect: number): void => {
      aspectRef.current = aspect;
      settleCamera();
    },
    [settleCamera],
  );

  const onPick = useCallback(
    (machine: MachineId): void => {
      if (phaseRef.current !== 'idle') return;
      if (machine === 'hero') {
        // The tap is the user gesture that lets sound start.
        playSound('coin');
        mixRef.current ??= startRoomMix();
        dispatch({ type: 'tap', machine, reducedMotion });
      } else {
        playSound('ui_toggle');
        setSoon(machine);
      }
    },
    [reducedMotion],
  );

  // The "coming soon" note clears itself.
  useEffect(() => {
    if (!soon) return undefined;
    const id = window.setTimeout(() => setSoon(null), MENU3D_CONFIG.soonToastMs);
    return () => window.clearTimeout(id);
  }, [soon]);

  // Phase effects: each phase owns its camera, its screen and its timers, and cleans up after itself.
  useEffect(() => {
    const renderer = rendererRef.current;
    if (flow.phase === 'idle') {
      setBootProgress(0);
      renderer?.setPaused(false);
      renderer?.setScreen({ kind: 'attract' });
      settleCamera();
      return undefined;
    }

    if (flow.phase === 'flying') {
      const target = heroScreenTarget();
      const started = performance.now();
      let raf = 0;
      /**
       * One frame of the flight: moves the camera along the path and fades the idle sway out.
       * @param now - Clock in milliseconds.
       * @returns Nothing.
       */
      const step = (now: number): void => {
        const t = clamp01((now - started) / MENU3D_CONFIG.flightMs);
        applyPose(flightPose(target, aspectRef.current, t), 1 - easeInOutCubic(t));
        if (t >= 1) dispatch({ type: 'flightDone' });
        else raf = requestAnimationFrame(step);
      };
      raf = requestAnimationFrame(step);
      return () => cancelAnimationFrame(raf);
    }

    if (flow.phase === 'booting') {
      settleCamera();
      playSound('crt_boot');
      const started = performance.now();
      const abort = new AbortController();
      let loaded = 0;
      let timer = 0;
      const fast = flow.fastBoot;
      rendererRef.current?.setScreen({ kind: 'insertCoin' });
      loadBootAssets((fraction) => {
        loaded = fraction;
      }, abort.signal)
        .catch((error: unknown) => console.error('Boot preload failed', error))
        .finally(() => {
          loaded = 1;
        });
      /**
       * Polls the boot once per 50 ms: updates the CRT bar and finishes when loading and the minimum time are both done.
       * @returns Nothing.
       */
      const tick = (): void => {
        const status = bootStatus(performance.now() - started, loaded, fast);
        setBootProgress(status.progress);
        if (status.done) {
          rendererRef.current?.setScreen({ kind: 'ready' });
          timer = window.setTimeout(() => dispatch({ type: 'bootDone' }), fast ? 0 : MENU3D_CONFIG.readyHoldMs);
          return;
        }
        rendererRef.current?.setScreen(status.stage === 'insertCoin' ? { kind: 'insertCoin' } : { kind: 'loading', progress: status.progress });
        timer = window.setTimeout(tick, 50);
      };
      tick();
      return () => {
        abort.abort();
        window.clearTimeout(timer);
      };
    }

    return undefined;
  }, [flow.phase, flow.fastBoot, settleCamera, applyPose]);

  // Leaving the room always stops the hum.
  useEffect(
    () => () => {
      mixRef.current?.stop();
      mixRef.current = null;
    },
    [],
  );

  const skip = useCallback((): void => dispatch({ type: 'skip' }), []);
  const back = useCallback((): void => {
    dispatch({ type: 'back' });
    mixRef.current?.stop();
    mixRef.current = null;
  }, []);

  return { flow, bootProgress, soon, onPick, onAspect, onRenderer, skip, back };
}
