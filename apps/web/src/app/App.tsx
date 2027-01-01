import { BrowserRouter } from 'react-router-dom';
import { I18nProvider } from '../i18n';
import { AppRoutes } from './routes';

/**
 * Application shell: providers and routes only.
 * @returns The app element.
 */
export function App() {
  return (
    <I18nProvider>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </I18nProvider>
  );
}
