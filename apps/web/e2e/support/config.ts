/** Ports of the e2e servers. They are private to this suite (5173 belongs to another project). */
export const E2E_PORTS = { web: 5190, server: 4590 } as const;

/** One phone size the suite runs at. */
export interface ViewportSpec {
  readonly name: string;
  readonly width: number;
  readonly height: number;
  /** Informational projects record failures but never fail the run. */
  readonly informational?: boolean;
}

/**
 * The sizes under test: four portrait phones, one landscape phone, and 200% browser zoom on a 390
 * phone (a 195x422 CSS pixel window), which is informational because it is below the 320px floor.
 */
export const VIEWPORTS: readonly ViewportSpec[] = [
  { name: 'p320x568', width: 320, height: 568 },
  { name: 'p360x800', width: 360, height: 800 },
  { name: 'p390x844', width: 390, height: 844 },
  { name: 'p430x932', width: 430, height: 932 },
  { name: 'l844x390', width: 844, height: 390 },
  { name: 'zoom200', width: 195, height: 422, informational: true },
];

/** The two locales. */
export const LANGS = ['en', 'he'] as const;

/** A locale code of the app. */
export type E2eLang = (typeof LANGS)[number];

/** Minimum tap target side in CSS pixels. */
export const MIN_TAP = 44;

/** Smallest board cell side (CSS px) that must hold at 390 and 430 wide. */
export const MIN_CELL = 44;
