import { Suspense } from 'react';
import { Route, Routes } from 'react-router-dom';
import { ComingSoon } from '../features/ComingSoon';
import { GameScreen } from '../features/game';
import { HomeScreen } from '../features/home';
import { HowToPlayScreen } from '../features/how-to-play';
import { RoomScreen } from '../features/menu3d';
import { SetupCpuLazy } from '../features/setup';

/**
 * The route table. Each screen replaces its placeholder as it is built.
 * @returns The routes element.
 */
export function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<HomeScreen />} />
      <Route path="/room" element={<RoomScreen fallback={<HomeScreen />} />} />
      <Route path="/how-to-play" element={<HowToPlayScreen />} />
      <Route
        path="/setup/cpu"
        element={
          <Suspense fallback={null}>
            <SetupCpuLazy />
          </Suspense>
        }
      />
      <Route path="/setup/2p" element={<ComingSoon />} />
      <Route path="/game" element={<GameScreen />} />
      <Route path="/result" element={<ComingSoon />} />
      <Route path="/join" element={<ComingSoon />} />
      <Route path="/room/:code" element={<ComingSoon />} />
      <Route path="/lobby" element={<ComingSoon />} />
      <Route path="/scoreboard" element={<ComingSoon />} />
      <Route path="*" element={<ComingSoon />} />
    </Routes>
  );
}
