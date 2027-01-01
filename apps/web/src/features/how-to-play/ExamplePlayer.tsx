import { useI18n } from '../../i18n';
import { HOW_TO_PLAY_CONFIG } from './config';
import { ExampleBoard } from './ExampleBoard';
import type { Example } from './examples';
import { useFrameCycle, usePrefersReducedMotion } from './useFrameCycle';

/**
 * Plays an example frame by frame with a caption. With reduced motion it shows every
 * frame as a still, side by side, so nothing is lost.
 * @param props - Component props.
 * @param props.example - The scripted scene to play.
 * @param props.compact - Draw the board beside the caption instead of above it.
 * @returns The example element.
 */
export function ExamplePlayer({ example, compact = false }: { example: Example; compact?: boolean }) {
  const { t } = useI18n();
  const reduced = usePrefersReducedMotion();
  const index = useFrameCycle(example.frames.length, HOW_TO_PLAY_CONFIG.frameMs, !reduced);
  const label = t(example.labelKey);

  if (reduced) {
    return (
      <ol aria-label={label} className="flex flex-wrap gap-gutter-md list-none p-0 m-0" data-example={example.id}>
        {example.frames.map((frame, i) => (
          <li key={frame.captionKey} className="flex flex-col items-center gap-gutter-xs max-w-[120px]">
            <ExampleBoard rows={frame.rows} />
            <span className="font-label text-label-sm text-on-surface-variant text-center">
              {i + 1}. {t(frame.captionKey)}
            </span>
          </li>
        ))}
      </ol>
    );
  }

  const frame = example.frames[index] ?? example.frames[0];
  if (!frame) return null;
  return (
    <div
      className={`flex ${compact ? 'flex-row items-center' : 'flex-col items-start'} gap-gutter-md`}
      data-example={example.id}
    >
      <ExampleBoard rows={frame.rows} label={label} />
      <p className="font-label text-label-sm text-on-surface-variant text-pretty min-h-[32px]">{t(frame.captionKey)}</p>
    </div>
  );
}
