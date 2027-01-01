import type { Difficulty } from '@splitz/shared';

/** Tunables of the Scoreboard screen, defined once. */
export const SCOREBOARD_CONFIG = {
  /** Where the links lead. */
  routes: { home: '/', play: '/setup/cpu' },
  /** Difficulties in display order. */
  difficulties: ['easy', 'medium', 'hard'] as readonly Difficulty[],
  /** Intl locale used to format dates for each app language. */
  dateLocales: { en: 'en-GB', he: 'he-IL' },
} as const;
