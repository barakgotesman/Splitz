import { BrowserRouter } from 'react-router-dom';
import { RoomProvider } from '../api-client';
import { I18nProvider } from '../i18n';
import { AppRoutes } from './routes';

/**
 * Application shell: providers and routes only.
 * @returns The app element.
 */
export function App() {
  return (
    <I18nProvider>
      <RoomProvider>
        <BrowserRouter>
          <AppRoutes />
        </BrowserRouter>
      </RoomProvider>
    </I18nProvider>
  );
}
