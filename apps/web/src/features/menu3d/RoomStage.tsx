import { useEffect, useMemo, useRef } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { LanguageSwitch, SoundToggle } from '../../components';
import { useI18n } from '../../i18n';
import { RoomCanvas } from '../../rendering/room/RoomCanvas';
import type { MachineId } from '../../rendering/room';
import { CrtToggle, requestCrtPowerOn } from '../crt';
import { useSoundSetting } from '../home/useSoundSetting';
import { markDeparture, lastMachine } from './departure';
import { recordNote } from './diagnostics';
import { DESTINATIONS, machineForPath } from './destinations';
import { Dock } from './Dock';
import { buildRoomLabels } from './labels';
import { syncRoute } from './routeSync';
import type { RouteSyncState } from './routeSync';
import { CLASSIC_PATH, ROOM_PATH } from './paths';
import { useRoomController } from './useRoomController';

/** Props for `RoomStage`. */
export interface RoomStageProps {
  /** True when the player asked for less motion. */
  readonly reducedMotion: boolean;
  /** The machine the player just came back from (plays the way out), or null. */
  readonly returningFrom: MachineId | null;
  /** Called if the renderer cannot start, so the layout can show the classic Home. */
  readonly onFail: (error: unknown) => void;
}

const PILL =
  'min-h-[44px] px-gutter-lg inline-flex items-center justify-center rounded border-2 font-label text-label-lg shadow-lip-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-phosphor-mint';

/**
 * The 3D arcade room as the front door. A three.js canvas shows the room; a tap on a machine (or a
 * dock button) flies the camera into its screen, the CRT boots behind a real loading bar, and the
 * real screen then fades in over it. Coming back plays it in reverse. The DOM is never drawn into a
 * texture. This file is the only place that joins the controller, the canvas, the dock and the router.
 * @param props - Component props.
 * @param props.reducedMotion - True to cut instead of flying.
 * @param props.returningFrom - The machine to pull back out of, or null.
 * @param props.onFail - Called when WebGL cannot start.
 * @returns The room layers (canvas and controls); the layout adds the screen host above them.
 */
export function RoomStage({ reducedMotion, returningFrom, onFail }: RoomStageProps) {
  const { t, dir } = useI18n();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { soundOn, toggleSound } = useSoundSetting();
  const labels = useMemo(() => buildRoomLabels(t), [t]);
  const remembered = useMemo(() => lastMachine(), []);
  const pathRef = useRef(pathname);
  pathRef.current = pathname;
  const syncRef = useRef<RouteSyncState>({ leftRoom: false });

  const controller = useRoomController({
    reducedMotion,
    soundOn,
    returningFrom,
    rememberedMachine: remembered,
    onOpen: (machine) => {
      markDeparture(machine);
      const path = DESTINATIONS[machine].path;
      // StrictMode runs effects twice in development; do not push the same entry twice.
      if (pathRef.current !== path) navigate(path);
      requestCrtPowerOn();
    },
  });
  const { flow, focused, failed, bootProgress, interacted } = controller;
  const idle = flow.phase === 'idle';
  const busy = flow.phase === 'flying' || flow.phase === 'booting' || flow.phase === 'returning';

  // Every screen sets its own title, so the room sets it again each time it is the one showing.
  useEffect(() => {
    if (flow.phase === 'idle' || flow.phase === 'returning') document.title = t('room.pageTitle');
  }, [t, flow.phase]);

  // Keep the room and the route in step: the route coming back to the room plays the way out.
  const { routeLeft, routeEntered } = controller;
  useEffect(() => {
    const atRoom = pathname === ROOM_PATH;
    const onScreenOf = machineForPath(pathname);
    const result = syncRoute(syncRef.current, flow.phase === 'ui', idle, atRoom, onScreenOf !== null);
    syncRef.current = result.state;
    if (result.action === 'playReturn') routeLeft();
    else if (result.action === 'enterScreen' && onScreenOf) routeEntered(onScreenOf);
  }, [pathname, flow.phase, idle, routeLeft, routeEntered]);

  // Escape backs out of the flight or the boot.
  const { back } = controller;
  useEffect(() => {
    /**
     * Returns to the doorway on Escape.
     * @param event - The key press.
     * @returns Nothing.
     */
    function onKey(event: KeyboardEvent): void {
      if (event.key === 'Escape') back();
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [back]);

  const machineName = flow.machine ? t(DESTINATIONS[flow.machine].menuKey) : '';
  let status = '';
  if (flow.phase === 'booting') status = t('room.loadingPercent', { percent: Math.round(bootProgress * 100) });
  else if (flow.phase === 'flying') status = t('room.status.opening', { machine: machineName });
  else if (flow.phase === 'returning') status = t('room.status.returning');

  return (
    <>
      <RoomCanvas
        labels={labels}
        dir={dir}
        reducedMotion={reducedMotion}
        onPick={controller.onPick}
        onHover={controller.onHover}
        onDrag={controller.onDrag}
        onDragEnd={controller.onDragEnd}
        onAspect={controller.onAspect}
        onRenderer={controller.onRenderer}
        onFail={onFail}
        onNote={recordNote}
      />

      <h1 className="sr-only">{t('room.scene')}</h1>
      <p role="status" aria-live="polite" className="sr-only">
        {status}
      </p>
      {failed ? (
        <p role="alert" className={`${PILL} absolute inset-x-gutter-lg top-20 z-30 border-error bg-ink/90 text-inverse-on-surface`}>
          {t('room.loadFailed')}
        </p>
      ) : null}

      <div inert={!idle} className={`pointer-events-none absolute inset-x-0 top-0 z-20 flex items-start justify-between gap-gutter-sm p-gutter-md ${idle ? '' : 'invisible'}`}>
        <Link to={CLASSIC_PATH} className={`${PILL} pointer-events-auto border-outline bg-ink/80 text-inverse-on-surface hover:border-phosphor-mint`}>
          {t('room.menu.classic')}
        </Link>
        <div className="pointer-events-auto flex items-center gap-gutter-xs">
          <LanguageSwitch />
          <SoundToggle soundOn={soundOn} onToggle={toggleSound} />
          <CrtToggle />
        </div>
      </div>

      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 flex flex-col items-center gap-gutter-sm px-gutter-md pb-[max(12px,env(safe-area-inset-bottom))]">
        {idle && focused ? (
          <p aria-hidden="true" data-testid="room-chip" className={`${PILL} border-phosphor-mint bg-ink/85 text-phosphor-mint`}>
            {t(DESTINATIONS[focused].menuKey)}
          </p>
        ) : null}
        {idle && !focused && !interacted ? (
          <p aria-hidden="true" className={`${PILL} border-phosphor-mint bg-ink/75 text-phosphor-mint motion-safe:animate-pulse`}>
            {t('room.tapHint')}
          </p>
        ) : null}
        {busy ? (
          <button
            type="button"
            onClick={controller.skip}
            className={`${PILL} pointer-events-auto self-end border-outline bg-tertiary-container text-on-tertiary-container active:translate-y-[2px]`}
          >
            {t('room.skipIntro')}
          </button>
        ) : (
          <div inert={!idle} className={`flex w-full justify-center ${idle ? '' : 'invisible'}`}>
            <Dock selected={focused} onFocusMachine={controller.focus} onOpen={controller.open} />
          </div>
        )}
      </div>
    </>
  );
}
