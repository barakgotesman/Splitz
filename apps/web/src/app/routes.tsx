import { Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { ComingSoon } from '../features/ComingSoon';
import { GameScreen } from '../features/game';
import { HomeScreen } from '../features/home';
import { HowToPlayLazy } from '../features/how-to-play';
import { JoinLazy } from '../features/join';
import { LobbyScreen } from '../features/lobby';
import { CLASSIC_PATH, RoomLayout } from '../features/menu3d';
import { OnlineGameScreen } from '../features/online-game';
import { ResultScreen } from '../features/result';
import { ScoreboardLazy } from '../features/scoreboard';
import { SetupCpuLazy, SetupTwoPlayerLazy } from '../features/setup';

/**
 * The route table. "/" is the 3D arcade room (the classic Home when the room cannot run) and the
 * five menu screens open inside its layout, so going back plays the fly-in in reverse. The game,
 * the result, the lobby and the classic Home at "/home" live outside it, so the room is freed there.
 * @returns The routes element.
 */
export function AppRoutes() {
  return (
    <Routes>
      <Route element={<RoomLayout fallback={<HomeScreen />} />}>
        <Route path="/" element={null} />
        <Route path="/how-to-play" element={<Suspense fallback={null}><HowToPlayLazy /></Suspense>} />
        <Route path="/setup/cpu" element={<Suspense fallback={null}><SetupCpuLazy /></Suspense>} />
        <Route path="/setup/2p" element={<Suspense fallback={null}><SetupTwoPlayerLazy /></Suspense>} />
        <Route path="/join" element={<Suspense fallback={null}><JoinLazy /></Suspense>} />
        <Route path="/scoreboard" element={<Suspense fallback={null}><ScoreboardLazy /></Suspense>} />
      </Route>
      <Route path={CLASSIC_PATH} element={<HomeScreen />} />
      <Route path="/room" element={<Navigate to="/" replace />} />
      <Route path="/room/:code" element={<Suspense fallback={null}><JoinLazy /></Suspense>} />
      <Route path="/game" element={<GameScreen />} />
      <Route path="/result" element={<ResultScreen />} />
      <Route path="/lobby" element={<LobbyScreen />} />
      <Route path="/game/online" element={<OnlineGameScreen />} />
      <Route path="*" element={<ComingSoon />} />
    </Routes>
  );
}
