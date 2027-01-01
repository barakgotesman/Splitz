import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Icon, PageFrame } from '../../components';
import { useI18n } from '../../i18n';
import type { TranslationKey } from '../../i18n';
import {
  CARDS_EXAMPLE,
  CONVERT_EXAMPLE,
  FOG_EXAMPLE,
  JUMP_EXAMPLE,
  SECRET_EXAMPLE,
  SHIFTING_EXAMPLE,
  SPLIT_EXAMPLE,
} from './examples';
import type { Example } from './examples';
import { ExamplePlayer } from './ExamplePlayer';

/** One rule or modifier card: a title, a sentence and an optional animated example. */
interface Topic {
  readonly id: string;
  readonly titleKey: TranslationKey;
  readonly bodyKey: TranslationKey;
  readonly example?: Example;
  /** Tailwind text color class for the title, from the Stitch card. */
  readonly accent: string;
}

const CORE_TOPICS: readonly Topic[] = [
  { id: 'split', titleKey: 'howTo.split.title', bodyKey: 'howTo.split.body', example: SPLIT_EXAMPLE, accent: 'text-primary' },
  { id: 'jump', titleKey: 'howTo.jump.title', bodyKey: 'howTo.jump.body', example: JUMP_EXAMPLE, accent: 'text-tertiary' },
  { id: 'convert', titleKey: 'howTo.convert.title', bodyKey: 'howTo.convert.body', example: CONVERT_EXAMPLE, accent: 'text-secondary' },
  { id: 'end', titleKey: 'howTo.end.title', bodyKey: 'howTo.end.body', accent: 'text-on-surface' },
];

const MODIFIER_TOPICS: readonly Topic[] = [
  { id: 'secret', titleKey: 'howTo.mod.secret.title', bodyKey: 'howTo.mod.secret.body', example: SECRET_EXAMPLE, accent: 'text-primary' },
  { id: 'shifting', titleKey: 'howTo.mod.shifting.title', bodyKey: 'howTo.mod.shifting.body', example: SHIFTING_EXAMPLE, accent: 'text-tertiary' },
  { id: 'cards', titleKey: 'howTo.mod.cards.title', bodyKey: 'howTo.mod.cards.body', example: CARDS_EXAMPLE, accent: 'text-secondary' },
  { id: 'fog', titleKey: 'howTo.mod.fog.title', bodyKey: 'howTo.mod.fog.body', example: FOG_EXAMPLE, accent: 'text-on-surface' },
];

/**
 * A card explaining one rule or modifier.
 * @param props - Component props.
 * @param props.topic - What to show.
 * @param props.raised - Use the raised core-rule card style instead of the flat modifier style.
 * @returns The article element.
 */
function TopicCard({ topic, raised }: { topic: Topic; raised: boolean }) {
  const { t } = useI18n();
  const style = raised
    ? 'bg-surface-container-lowest shadow-lip-sm'
    : 'bg-surface-container';
  return (
    <article className={`${style} border-2 border-outline rounded-md p-gutter-md flex flex-col gap-gutter-sm`} data-topic={topic.id} data-stagger>
      <h3 className={`font-title text-title-md ${topic.accent}`}>{t(topic.titleKey)}</h3>
      <p className="font-body text-body-md text-on-surface text-pretty">{t(topic.bodyKey)}</p>
      {topic.example && <ExamplePlayer example={topic.example} />}
    </article>
  );
}

/**
 * The How to Play screen: the base rules, then the four modifiers, each with a small animated example.
 * @returns The screen element.
 */
export function HowToPlayScreen() {
  const { t } = useI18n();

  useEffect(() => {
    document.title = t('howTo.pageTitle');
  }, [t]);

  return (
    <PageFrame>
      <header className="flex items-center justify-between gap-gutter-sm">
        <Link
          to="/"
          data-sfx="back"
          aria-label={t('howTo.backHome')}
          className="min-h-[44px] min-w-[44px] p-gutter-sm bg-surface-container-lowest text-on-surface border-2 border-outline rounded shadow-lip-sm hover:bg-surface-container-high active:translate-y-[2px] active:shadow-lip-xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary inline-flex items-center justify-center"
        >
          <Icon name="arrow_back" className="rtl:scale-x-[-1]" />
        </Link>
        <h1 className="font-headline text-headline-md text-tertiary text-center">{t('howTo.title')}</h1>
        <div className="w-[44px]" aria-hidden="true" />
      </header>

      <main className="flex flex-col gap-gutter-md">
        <section aria-labelledby="howto-core" className="flex flex-col gap-gutter-sm">
          <h2 id="howto-core" className="font-title text-title-lg text-on-surface">
            {t('howTo.core.title')}
          </h2>
          {CORE_TOPICS.map((topic) => (
            <TopicCard key={topic.id} topic={topic} raised />
          ))}
        </section>

        <section aria-labelledby="howto-mods" className="flex flex-col gap-gutter-sm">
          <h2 id="howto-mods" className="font-title text-title-lg text-on-surface">
            {t('howTo.mods.title')}
          </h2>
          <p className="font-body text-body-md text-on-surface-variant text-pretty">{t('howTo.mods.intro')}</p>
          {MODIFIER_TOPICS.map((topic) => (
            <TopicCard key={topic.id} topic={topic} raised={false} />
          ))}
        </section>
      </main>
    </PageFrame>
  );
}
