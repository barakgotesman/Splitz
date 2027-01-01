import { BrowserRouter } from 'react-router-dom';
import { RoomProvider } from '../api-client';
import { CrtOverlay } from '../features/crt';
import { I18nProvider } from '../i18n';
import { AudioProvider, RouteMusic } from '../services/audio';
import { AppRoutes } from './routes';

/**
 * Application shell: providers and routes only.
 * @returns The app element.
 */
export function App() {
  return (
    <I18nProvider>
      <AudioProvider>
        <RoomProvider>
          <BrowserRouter>
            <RouteMusic />
            <AppRoutes />
          </BrowserRouter>
          <CrtOverlay />
        </RoomProvider>
      </AudioProvider>
    </I18nProvider>
  );
}
