import { useRef } from 'react';
import type { ReactNode } from 'react';
import { useSlideIn } from '../motion';
import type { SlideFrom } from '../motion';

/** Props for `SlideIn`. */
export interface SlideInProps {
  /** Where it comes from: `start` and `end` follow the reading direction, `up` rises a few pixels. */
  readonly from?: SlideFrom;
  readonly className?: string;
  readonly children: ReactNode;
}

/**
 * A wrapper that slides its content in when it mounts. Put it inside a live region (give it a `key` that
 * changes with the message); the region itself is never animated, so assistive tech reads the text at once.
 * @param props - Component props.
 * @param props.from - The side it comes from.
 * @param props.className - Extra classes.
 * @param props.children - The content.
 * @returns The wrapper element.
 */
export function SlideIn({ from = 'start', className, children }: SlideInProps) {
  const ref = useRef<HTMLDivElement | null>(null);
  useSlideIn(ref, from);
  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  );
}
