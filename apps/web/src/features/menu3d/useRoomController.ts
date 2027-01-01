import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { machineScreenTarget, MACHINE_IDS } from '../../rendering/room';
import type { CameraPose, MachineId, RoomRenderer } from '../../rendering/room';
import { bootStatus } from './boot';
import { loadBootAssets } from './bootLoader';
import { clamp01, easeInOutCubic, flightPose, idlePose, screenFillPose, yawToMachine } from './cameraPath';
import { MENU3D_CONFIG } from './config';
import { initialFlow, flowReducer } from './flow';
import type { FlowState } from './flow';
import { playSound, startRoomMix } from './roomAudio';
import type { RoomMix } from './roomAudio';
import { useLookControl } from './useLookControl';

/** What the controller needs from the stage that owns it. */
export interface RoomControllerOptions {
  /** True when the player asked for less motion: no flight, no waiting. */
  readonly reducedMotion: boolean;
  /** Whether sound is switched on. */
  readonly soundOn: boolean;
  /** The machine the player just came back from (plays the reverse), or null on a first visit. */
  readonly returningFrom: MachineId | null;
  /** The machine used last in an earlier visit: lit up at the doorway. */
  readonly rememberedMachine: MachineId | null;
  /** Called once when a machine's boot is finished: the stage opens its real screen. */
  readonly onOpen: (machine: MachineId) => void;
}

/** What the controller gives the stage. */
export interface RoomController {
  /** The flow state. */
  readonly flow: FlowState;
  /** Loading bar fill during the boot, 0 to 1 (for the screen-reader status). */
  readonly bootProgress: number;
  /** The machine that is focused, hovered or selected (it gets the label chip and a stronger glow). */
  readonly focused: MachineId | null;
  /** True after a screen's code failed to load, until the next try. */
  readonly failed: boolean;
  /** True once the player has tapped or dragged (the first hint then goes away). */
  readonly interacted: boolean;
  /** Hand this to the canvas: a tap landed on a machine. */
  readonly onPick: (machine: MachineId) => void;
  /** Hand this to the canvas: the mouse moved over a machine (or away). */
  readonly onHover: (machine: MachineId | null) => void;
  /** Hand this to the canvas: a drag moved. */
  readonly onDrag: (dxPx: number, widthPx: number) => void;
  /** Hand this to the canvas: a drag was released. */
  readonly onDragEnd: (velocityPxPerMs: number) => void;
  /** Hand this to the canvas: the drawing aspect changed. */
  readonly onAspect: (aspect: number) => void;
  /** Hand this to the canvas: the renderer appeared or went away. */
  readonly onRenderer: (renderer: RoomRenderer | null) => void;
  /** Focus from the dock or the keyboard: highlights the machine and turns to face it. Null clears it. */
  readonly focus: (machine: MachineId | null) => void;
  /** Opens a machine from the dock or the keyboard (the same as tapping it). */
  readonly open: (machine: MachineId) => void;
  /** The Skip intro control. */
  readonly skip: () => void;
  /** Cancels the flight or the boot and returns to the doorway. */
  readonly back: () => void;
  /** The route came back to the room while a screen was open: play the way out. */
  readonly routeLeft: () => void;
  /** The route moved to a machine's screen without a flight. */
  readonly routeEntered: (machine: MachineId) => void;
}

/**
 * Runs the menu: turns taps into the flight, drives the camera frame by frame, runs the real
 * boot (chunk and sound loading behind the CRT loading bar), hands over to the real UI, and plays
 * the way back. The state machine, the camera maths and the look-around maths are pure and live
 * in their own files; this hook only connects them to time, the renderer and the audio.
 * @param options - Settings and callbacks from the stage.
 * @returns The controller.
 */
export function useRoomController(options: RoomControllerOptions): RoomController {
  const { reducedMotion, soundOn, returningFrom, rememberedMachine, onOpen } = options;
  const [flow, dispatch] = useReducer(flowReducer, undefined, () => initialFlow(returningFrom, reducedMotion));
  const [bootProgress, setBootProgress] = useState(0);
  const [focused, setFocused] = useState<MachineId | null>(returningFrom ?? rememberedMachine);
  const [failed, setFailed] = useState(false);
  const [interacted, setInteracted] = useState(false);
  const rendererRef = useRef<RoomRenderer | null>(null);
  const aspectRef = useRef(0.5);
  const mixRef = useRef<RoomMix | null>(null);
  const phaseRef = useRef(flow.phase);
  phaseRef.current = flow.phase;
  const machineRef = useRef(flow.machine);
  machineRef.current = flow.machine;
  const soundRef = useRef(soundOn);
  soundRef.current = soundOn;
  const onOpenRef = useRef(onOpen);
  onOpenRef.current = onOpen;
  /** Width of the canvas during the last drag, for turning the release speed into a fling. */
  const dragWidthRef = useRef(1);
  /** The machine to face when the room settles after the way back. */
  const faceRef = useRef<MachineId | null>(null);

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

  const look = useLookControl({
    getAspect: () => aspectRef.current,
    apply: (yaw) => applyPose(idlePose(aspectRef.current, yaw), 1),
    isIdle: () => phaseRef.current === 'idle',
  });

  /**
   * Puts the camera at its resting place for the current phase (idle, or filling the viewport with the screen).
   * @returns Nothing.
   */
  const settleCamera = useCallback((): void => {
    const phase = phaseRef.current;
    const machine = machineRef.current;
    if (phase === 'idle') applyPose(idlePose(aspectRef.current, look.getYaw()), 1);
    else if ((phase === 'booting' || phase === 'ui' || phase === 'returning') && machine) applyPose(screenFillPose(machineScreenTarget(machine), aspectRef.current), 0);
  }, [applyPose, look]);

  const onRenderer = useCallback(
    (renderer: RoomRenderer | null): void => {
      rendererRef.current = renderer;
      if (renderer) {
        for (const id of MACHINE_IDS) renderer.setScreen(id, { kind: 'attract' });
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

  // The focused machine glows harder. (Also when the renderer appears after the focus was chosen.)
  useEffect(() => {
    rendererRef.current?.setFocus(flow.phase === 'idle' ? focused : flow.machine);
  }, [focused, flow.phase, flow.machine]);

  const open = useCallback(
    (machine: MachineId): void => {
      if (phaseRef.current !== 'idle') return;
      // The tap is the user gesture that lets sound start.
      playSound('coin');
      mixRef.current ??= startRoomMix();
      look.glanceTo(null);
      setInteracted(true);
      setFailed(false);
      setFocused(machine);
      dispatch({ type: 'tap', machine, reducedMotion });
    },
    [look, reducedMotion],
  );

  const onHover = useCallback((machine: MachineId | null): void => {
    if (phaseRef.current === 'idle') setFocused(machine);
  }, []);

  const focus = useCallback(
    (machine: MachineId | null): void => {
      if (phaseRef.current !== 'idle') return;
      setFocused(machine);
      // Glancing (turning the camera) is for the dock and the keyboard; the mouse only highlights.
      look.glanceTo(machine ? yawToMachine(machine, aspectRef.current) : null);
    },
    [look],
  );

  const onDrag = useCallback(
    (dxPx: number, widthPx: number): void => {
      setInteracted(true);
      dragWidthRef.current = widthPx;
      look.drag(dxPx, widthPx);
    },
    [look],
  );

  const onDragEnd = useCallback((velocity: number): void => look.release(velocity, dragWidthRef.current), [look]);

  // Sound on or off: the room fades out or back in, and starts if it never did (the toggle is a gesture).
  useEffect(() => {
    if (!soundOn) {
      mixRef.current?.setLevel(0, 0.2);
      return;
    }
    if (!mixRef.current && phaseRef.current !== 'idle' && phaseRef.current !== 'returning') return;
    mixRef.current ??= startRoomMix();
    mixRef.current?.setLevel(phaseRef.current === 'ui' ? MENU3D_CONFIG.duck.level : 1, 0.3);
  }, [soundOn]);

  // Phase effects: each phase owns its camera, its screen and its timers, and cleans up after itself.
  useEffect(() => {
    const renderer = rendererRef.current;
    const machine = flow.machine;

    if (flow.phase === 'idle') {
      setBootProgress(0);
      renderer?.setPaused(false);
      for (const id of MACHINE_IDS) renderer?.setScreen(id, { kind: 'attract' });
      if (faceRef.current) {
        // Back from a screen: the camera ends up looking at the machine the player came from.
        const face = faceRef.current;
        faceRef.current = null;
        setFocused(face);
        look.setYaw(yawToMachine(face, aspectRef.current));
      } else settleCamera();
      mixRef.current?.setLevel(soundRef.current ? 1 : 0, 0.4);
      return undefined;
    }
    if (!machine) return undefined;
    const target = machineScreenTarget(machine);

    if (flow.phase === 'flying') {
      const from = idlePose(aspectRef.current, look.getYaw());
      const started = performance.now();
      let raf = 0;
      /**
       * One frame of the flight: moves the camera along the path and fades the idle sway out.
       * @param now - Clock in milliseconds.
       * @returns Nothing.
       */
      const step = (now: number): void => {
        const t = clamp01((now - started) / MENU3D_CONFIG.flightMs);
        applyPose(flightPose(target, aspectRef.current, t, from), 1 - easeInOutCubic(t));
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
      let cancelled = false;
      const fast = flow.fastBoot;
      rendererRef.current?.setScreen(machine, { kind: 'insertCoin' });
      loadBootAssets(
        machine,
        (fraction) => {
          loaded = fraction;
        },
        abort.signal,
      )
        .then(() => {
          loaded = 1;
        })
        .catch((error: unknown) => {
          if (cancelled) return;
          console.error('Boot preload failed', error);
          window.clearTimeout(timer);
          setFailed(true);
          dispatch({ type: 'back' });
        });
      /**
       * Polls the boot once per 50 ms: updates the CRT bar and finishes when loading and the minimum time are both done.
       * @returns Nothing.
       */
      const tick = (): void => {
        const status = bootStatus(performance.now() - started, loaded, fast);
        setBootProgress(status.progress);
        if (status.done) {
          rendererRef.current?.setScreen(machine, { kind: 'ready' });
          timer = window.setTimeout(() => dispatch({ type: 'bootDone' }), fast ? 0 : MENU3D_CONFIG.readyHoldMs);
          return;
        }
        rendererRef.current?.setScreen(machine, status.stage === 'insertCoin' ? { kind: 'insertCoin' } : { kind: 'loading', progress: status.progress });
        timer = window.setTimeout(tick, 50);
      };
      tick();
      return () => {
        cancelled = true;
        abort.abort();
        window.clearTimeout(timer);
      };
    }

    if (flow.phase === 'ui') {
      // The real screen takes over: stop drawing, let the room's sound fall away behind it.
      settleCamera();
      renderer?.setPaused(true);
      mixRef.current?.setLevel(MENU3D_CONFIG.duck.level, MENU3D_CONFIG.duck.seconds);
      onOpenRef.current(machine);
      return undefined;
    }

    // Returning: the screen switches off, then the camera pulls back to the doorway.
    faceRef.current = machine;
    renderer?.setPaused(false);
    if (soundRef.current) {
      mixRef.current ??= startRoomMix();
      mixRef.current?.setLevel(1, 0.9);
    }
    playSound('ui_back');
    const fill = screenFillPose(target, aspectRef.current);
    const end = idlePose(aspectRef.current, yawToMachine(machine, aspectRef.current));
    const started = performance.now();
    let raf = 0;
    /**
     * One frame of the way back: first the CRT collapses, then the camera flies the flight in reverse.
     * @param now - Clock in milliseconds.
     * @returns Nothing.
     */
    const step = (now: number): void => {
      const elapsed = now - started;
      if (elapsed < MENU3D_CONFIG.powerOffMs) {
        applyPose(fill, 0);
        rendererRef.current?.setScreen(machine, { kind: 'powerOff', progress: clamp01(elapsed / MENU3D_CONFIG.powerOffMs) });
        raf = requestAnimationFrame(step);
        return;
      }
      const u = clamp01((elapsed - MENU3D_CONFIG.powerOffMs) / MENU3D_CONFIG.returnMs);
      rendererRef.current?.setScreen(machine, { kind: 'powerOff', progress: 1 });
      applyPose(flightPose(target, aspectRef.current, 1 - u, end), easeInOutCubic(u));
      if (u >= 1) dispatch({ type: 'returnDone' });
      else raf = requestAnimationFrame(step);
    };
    applyPose(fill, 0);
    rendererRef.current?.setScreen(machine, { kind: 'ready' });
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [flow.phase, flow.machine, flow.fastBoot, settleCamera, applyPose, look]);

  // Leaving the room always stops the hum.
  useEffect(
    () => () => {
      mixRef.current?.stop();
      mixRef.current = null;
    },
    [],
  );

  const skip = useCallback((): void => dispatch({ type: 'skip' }), []);
  const back = useCallback((): void => dispatch({ type: 'back' }), []);
  const routeLeft = useCallback((): void => dispatch({ type: 'routeLeft', reducedMotion }), [reducedMotion]);
  const routeEntered = useCallback((machine: MachineId): void => dispatch({ type: 'routeEntered', machine }), []);

  return { flow, bootProgress, focused, failed, interacted, onPick: open, onHover, onDrag, onDragEnd, onAspect, onRenderer, focus, open, skip, back, routeLeft, routeEntered };
}
