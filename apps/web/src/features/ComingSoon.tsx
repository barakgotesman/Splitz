import { ArcadeButton, PageFrame } from '../components';
import { useI18n } from '../i18n';

/**
 * Temporary stand-in for a screen that has not been built yet.
 * @returns The placeholder screen.
 */
export function ComingSoon() {
  const { t } = useI18n();
  return (
    <PageFrame>
      <p className="font-body text-body-md">{t('common.comingSoon')}</p>
      <ArcadeButton to="/" variant="surface">
        {t('common.home')}
      </ArcadeButton>
    </PageFrame>
  );
}
