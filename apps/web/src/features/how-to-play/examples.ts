import type { TranslationKey } from '../../i18n';

/**
 * Cell codes used by the example boards (presentation only, not game rules):
 * `.` empty, `#` wall, `a` mint blob, `b` cherry blob, `S` shielded mint blob,
 * `w` square marked to become a wall, `o` wall marked to open,
 * `p` hidden secret pick, `F` fog.
 */
export type ExampleRows = readonly string[];

/** One still of an example, with the caption that explains it. */
export interface ExampleFrame {
  readonly rows: ExampleRows;
  readonly captionKey: TranslationKey;
}

/** A small scripted scene, played frame by frame. */
export interface Example {
  readonly id: string;
  /** Screen-reader description of the whole example. */
  readonly labelKey: TranslationKey;
  readonly frames: readonly ExampleFrame[];
}

/** Split: the blob clones into a neighbouring square. */
export const SPLIT_EXAMPLE: Example = {
  id: 'split',
  labelKey: 'howTo.split.example',
  frames: [
    { rows: ['...', '.a.', '...'], captionKey: 'howTo.split.f0' },
    { rows: ['...', '.aa', '...'], captionKey: 'howTo.split.f1' },
  ],
};

/** Jump: the blob leaps over a wall and leaves its square. */
export const JUMP_EXAMPLE: Example = {
  id: 'jump',
  labelKey: 'howTo.jump.example',
  frames: [
    { rows: ['...', 'a#.', '...'], captionKey: 'howTo.jump.f0' },
    { rows: ['...', '.#a', '...'], captionKey: 'howTo.jump.f1' },
  ],
};

/** Convert: landing next to enemies flips them. */
export const CONVERT_EXAMPLE: Example = {
  id: 'convert',
  labelKey: 'howTo.convert.example',
  frames: [
    { rows: ['a..', '...', '.bb'], captionKey: 'howTo.convert.f0' },
    { rows: ['a..', '.a.', '.bb'], captionKey: 'howTo.convert.f1' },
    { rows: ['a..', '.a.', '.aa'], captionKey: 'howTo.convert.f2' },
  ],
};

/** Secret Moves: both picks hidden, then revealed together. */
export const SECRET_EXAMPLE: Example = {
  id: 'secret',
  labelKey: 'howTo.mod.secret.example',
  frames: [
    { rows: ['a..', '...', '..b'], captionKey: 'howTo.mod.secret.f0' },
    { rows: ['ap.', '...', '.pb'], captionKey: 'howTo.mod.secret.f1' },
    { rows: ['aa.', '...', '.bb'], captionKey: 'howTo.mod.secret.f2' },
  ],
};

/** Shifting Floor: two squares are marked, then the floor changes. */
export const SHIFTING_EXAMPLE: Example = {
  id: 'shifting',
  labelKey: 'howTo.mod.shifting.example',
  frames: [
    { rows: ['..w', '.o.', '...'], captionKey: 'howTo.mod.shifting.f0' },
    { rows: ['..#', '...', '...'], captionKey: 'howTo.mod.shifting.f1' },
  ],
};

/** Power Cards: Shield, Block and Double in turn. */
export const CARDS_EXAMPLE: Example = {
  id: 'cards',
  labelKey: 'howTo.mod.cards.example',
  frames: [
    { rows: ['b..', '.a.', '...'], captionKey: 'howTo.mod.cards.f0' },
    { rows: ['b..', '.S.', '...'], captionKey: 'howTo.mod.cards.f1' },
    { rows: ['b#.', '.S.', '...'], captionKey: 'howTo.mod.cards.f2' },
    { rows: ['b#.', '.Sa', '...'], captionKey: 'howTo.mod.cards.f3' },
  ],
};

/** Fog: only squares near your blobs are visible. */
export const FOG_EXAMPLE: Example = {
  id: 'fog',
  labelKey: 'howTo.mod.fog.example',
  frames: [
    { rows: ['a..FF', '...FF', '...FF'], captionKey: 'howTo.mod.fog.f0' },
    { rows: ['aa..F', '...bF', '....F'], captionKey: 'howTo.mod.fog.f1' },
  ],
};
