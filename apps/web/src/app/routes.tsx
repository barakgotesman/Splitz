import { Suspense } from 'react';
import { Route, Routes } from 'react-router-dom';
import { ComingSoon } from '../features/ComingSoon';
import { GameScreen } from '../features/game';
import { HomeScreen } from '../features/home';
import { HowToPlayScreen } from '../features/how-to-play';
import { JoinRoomScreen } from '../features/join';
import { LobbyScreen } from '../features/lobby';
import { RoomScreen } from '../features/menu3d';
import { OnlineGameScreen } from '../features/online-game';
import { ResultScreen } from '../features/result';
import { ScoreboardScreen } from '../features/scoreboard';
import { SetupCpuLazy, SetupTwoPlayerScreen } from '../features/setup';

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
      <Route path="/setup/2p" element={<SetupTwoPlayerScreen />} />
      <Route path="/game" element={<GameScreen />} />
      <Route path="/result" element={<ResultScreen />} />
      <Route path="/join" element={<JoinRoomScreen />} />
      <Route path="/room/:code" element={<JoinRoomScreen />} />
      <Route path="/lobby" element={<LobbyScreen />} />
      <Route path="/game/online" element={<OnlineGameScreen />} />
      <Route path="/scoreboard" element={<ScoreboardScreen />} />
      <Route path="*" element={<ComingSoon />} />
    </Routes>
  );
}
