import { Suspense, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { CRT_CONFIG, useCrtSetting } from '../crt';
import { MENU3D_CONFIG } from './config';
import { DebugPanel } from './DebugPanel';
import { consumeDeparture } from './departure';
import { RoomStageLazy } from './lazy';
import { ROOM_PATH } from './paths';
import { useMediaQuery } from './useMediaQuery';
import { useRoomEnvironment } from './useRoomEnvironment';

/**
 * Hosts a menu screen over the room: it fades in (the cross-fade from the CRT to the real DOM
 * screen) and scrolls on its own, because the room underneath is a fixed full-screen layer.
 * @param props - Component props.
 * @param props.children - The screen.
 * @returns The host element.
 */
function ScreenHost({ children }: { children: ReactNode }) {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const raf = requestAnimationFrame(() => setVisible(true));
    return () => cancelAnimationFrame(raf);
  }, []);
  return (
    <div
      data-testid="room-screen-host"
      className="absolute inset-0 z-40 overflow-y-auto bg-background transition-opacity ease-out"
      style={{ opacity: visible ? 1 : 0, transitionDuration: `${MENU3D_CONFIG.crossFadeMs}ms` }}
    >
      {children}
    </div>
  );
}

/**
 * The layout of the front door and of the screens that open from it. At "/" it shows the 3D arcade
 * room; the classic 2D Home is shown instead when WebGL is missing, the player wants less motion or
 * more contrast, or the renderer fails. The room is built only once the player has stood at "/" (a
 * direct link to a screen never pays for it), lives in its own lazy code chunk, and is freed the
 * moment the player leaves this layout (the game, the lobby) and rebuilt on return. Menu screens
 * render inside it through the outlet, over the paused room, so going back plays the fly-in in reverse.
 * @param props - Component props.
 * @param props.fallback - The classic Home, shown at "/" when the room cannot run.
 * @returns The layout element.
 */
export function RoomLayout({ fallback }: { fallback: ReactNode }) {
  const { pathname, search } = useLocation();
  const debug = new URLSearchParams(search).get('debug') === 'room';
  const env = useRoomEnvironment();
  const { crtOn } = useCrtSetting();
  // With the CRT effect on, wide windows show the app inside the phone-width cabinet column; the room must fit that column.
  const wide = useMediaQuery(`(min-width: ${CRT_CONFIG.bezel.minViewportPx}px)`);
  const columnar = crtOn && wide;
  const atRoom = pathname === ROOM_PATH;
  const [armed, setArmed] = useState(false);
  // The stage is built the first time the player stands at the room, and stays until the layout goes away.
  if (!armed && atRoom && env.mode === 'room') setArmed(true);
  // Captured once, when the layout mounts: are we coming back from a screen? (The game unmounts the layout.)
  const [returningFrom] = useState(consumeDeparture);

  if (env.mode === 'classic' || !armed) {
    return (
      <>
        {debug && atRoom ? <DebugPanel /> : null}
        {atRoom ? fallback : <Outlet />}
      </>
    );
  }

  return (
    <div
      className={`fixed overflow-hidden bg-ink text-on-surface ${columnar ? 'inset-x-0 inset-y-[10px] mx-auto w-full' : 'inset-0'}`}
      style={columnar ? { maxWidth: CRT_CONFIG.bezel.columnMaxPx } : undefined}
      data-testid="room-root"
    >
      <Suspense fallback={null}>
        <RoomStageLazy reducedMotion={env.reducedMotion} returningFrom={returningFrom} onFail={env.reportFailure} />
      </Suspense>
      {debug && atRoom ? <DebugPanel /> : null}
      {atRoom ? null : (
        <ScreenHost>
          <Outlet />
        </ScreenHost>
      )}
    </div>
  );
}

/**
 * The old "/room" address: goes to the room at "/" and keeps the query (for example `?debug=room`).
 * @returns A redirect element.
 */
export function RoomRedirect() {
  const { search } = useLocation();
  return <Navigate to={{ pathname: ROOM_PATH, search }} replace />;
}
