import { useEffect, useId } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ONLINE_ERROR_KEYS } from '../../api-client';
import { Icon, PageFrame, SlideIn, buttonClasses } from '../../components';
import { useI18n } from '../../i18n';
import { JOIN_CONFIG } from './config';
import { ModeTabs } from './ModeTabs';
import { useJoinForm } from './useJoinForm';

const INPUT_BASE =
  'w-full bg-surface-dim text-on-surface placeholder:text-on-surface-variant border-2 rounded ' +
  'focus:border-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary';

/**
 * The Join Room screen, also served at the invite URL `/room/:code` (which prefills the code).
 * A segmented control switches between joining a room by code and hosting a new one (the invite URL
 * opens in join mode); either way it continues to the lobby. The code stays Latin and
 * left-to-right in Hebrew too; the labels and the layout mirror.
 * @returns The screen element.
 */
export function JoinRoomScreen() {
  const { t } = useI18n();
  const { code: inviteCode = '' } = useParams();
  const form = useJoinForm(inviteCode);
  const ids = { tabs: useId(), code: useId(), name: useId(), codeHint: useId(), nameHint: useId(), error: useId() };
  const hosting = form.mode === 'host';
  const busy = form.busy !== null;
  const codeInvalid = form.error?.field === 'code';
  const nameInvalid = form.error?.field === 'name';

  useEffect(() => {
    document.title = t('join.pageTitle');
  }, [t]);

  return (
    <PageFrame className="gap-gutter-lg">
      <header className="flex items-center justify-between gap-gutter-sm">
        <Link
          to="/"
          data-sfx="back"
          aria-label={t('join.backHome')}
          className="min-h-[44px] min-w-[44px] p-gutter-sm bg-surface-container-lowest text-on-surface border-2 border-outline rounded shadow-lip-sm hover:bg-surface-container-high active:translate-y-[2px] active:shadow-lip-xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary inline-flex items-center justify-center"
        >
          <Icon name="arrow_back" className="rtl:scale-x-[-1]" />
        </Link>
        <h1 className="font-headline text-headline-md text-tertiary text-center">{t('join.title')}</h1>
        <div className="w-[44px]" aria-hidden="true" />
      </header>

      <form onSubmit={form.onSubmit} noValidate className="flex flex-col gap-gutter-lg flex-1 justify-between">
        <main className="flex flex-col gap-gutter-lg flex-1 justify-start">
          <section
            id={`${ids.tabs}-panel`}
            role="tabpanel"
            data-stagger
            aria-labelledby={`${ids.tabs}-tab-${form.mode}`}
            className="bg-surface-container-lowest border-2 border-outline rounded-lg p-gutter-lg shadow-lip flex flex-col gap-gutter-lg"
          >
            <ModeTabs mode={form.mode} onChange={form.setMode} idBase={ids.tabs} />
            {/* Switching tabs: the tab's own content fades in with a small rise (keyed on the mode). */}
            <SlideIn key={form.mode} from="up">
            {hosting ? (
              <p className="font-body text-body-md text-on-surface-variant text-pretty">{t('join.host.explain')}</p>
            ) : (
            <div className="flex flex-col gap-gutter-xs">
              <label htmlFor={ids.code} className="font-label text-label-lg text-on-surface">
                {t('join.code.label')}
              </label>
              {/* The code is Latin and LTR in every language, so the icon and text sit left together. */}
              <div dir="ltr" className="relative flex items-center">
                <Icon name="key" className="absolute start-3 text-primary pointer-events-none" />
                <input
                  id={ids.code}
                  type="text"
                  value={form.code}
                  onChange={form.onCodeChange}
                  maxLength={JOIN_CONFIG.codeMaxLength}
                  placeholder={t('join.code.placeholder')}
                  autoComplete="off"
                  autoCapitalize="characters"
                  autoCorrect="off"
                  spellCheck={false}
                  inputMode="text"
                  aria-invalid={codeInvalid}
                  aria-describedby={`${ids.codeHint}${form.error ? ` ${ids.error}` : ''}`}
                  className={`${INPUT_BASE} ${codeInvalid ? 'border-error' : 'border-outline'} min-h-[52px] ps-10 pe-gutter-md py-gutter-sm font-mono text-mono-lg uppercase tracking-widest`}
                />
              </div>
              <span id={ids.codeHint} className="font-label text-label-sm text-on-surface-variant">
                {t('join.code.hint')}
              </span>
            </div>
            )}
            </SlideIn>

            <div className="flex flex-col gap-gutter-xs">
              <label htmlFor={ids.name} className="font-label text-label-lg text-on-surface">
                {t('join.name.label')}
              </label>
              {/* dir="auto": a Hebrew or Latin name reads in its own direction, whatever the page language. */}
              <input
                id={ids.name}
                type="text"
                dir="auto"
                value={form.name}
                onChange={form.onNameChange}
                maxLength={JOIN_CONFIG.nameMaxLength}
                placeholder={t('join.name.placeholder')}
                autoComplete="nickname"
                aria-invalid={nameInvalid}
                aria-describedby={`${ids.nameHint}${form.error ? ` ${ids.error}` : ''}`}
                className={`${INPUT_BASE} ${nameInvalid ? 'border-error' : 'border-outline'} min-h-[48px] px-gutter-md py-gutter-sm font-body text-body-lg`}
              />
              <span id={ids.nameHint} className="font-label text-label-sm text-on-surface-variant">
                {t('join.name.hint')}
              </span>
            </div>

            {/* Always mounted, so screen readers announce the text when it appears. */}
            <p
              id={ids.error}
              role="status"
              aria-live="polite"
              className={
                form.error
                  ? 'flex items-center gap-gutter-sm bg-error-container text-on-error-container border-2 border-error rounded p-gutter-sm font-label text-label-lg'
                  : 'sr-only'
              }
            >
              {form.error && (
                <>
                  <Icon name="error" className="text-error shrink-0" />
                  <span>{t(ONLINE_ERROR_KEYS[form.error.code])}</span>
                </>
              )}
            </p>
          </section>
        </main>

        <footer data-stagger className="flex flex-col gap-gutter-sm">
          <button
            type="submit"
            disabled={busy}
            className={buttonClasses(hosting ? 'gold' : 'primary', 'min-h-[52px] w-full')}
          >
            {hosting ? (
              <>
                <Icon name="add_circle" />
                <span>{t(busy ? 'join.creating' : 'join.create')}</span>
              </>
            ) : (
              <>
                <span>{t(busy ? 'join.submitting' : 'join.submit')}</span>
                <Icon name="login" className="rtl:scale-x-[-1]" />
              </>
            )}
          </button>
        </footer>
      </form>
    </PageFrame>
  );
}
