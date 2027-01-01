import { useRef } from 'react';
import type { HTMLAttributes } from 'react';
import { usePop, useCountUp } from '../motion';
import type { CountUpOptions } from '../motion';

/** Props for `CountUp`. */
export interface CountUpProps extends Omit<HTMLAttributes<HTMLSpanElement>, 'children'> {
  /** The number to count to. */
  readonly value: number;
  /** Count options: from zero, duration, delay. */
  readonly count?: CountUpOptions;
  /** True to also pulse the number when it changes (the game score). */
  readonly bump?: boolean;
}

/**
 * A number that counts to its value (always left-to-right digits, also in Hebrew) and can bump when it
 * changes. With motion off it is just the number. Pass an `aria-label` with the final value when the
 * number changes while assistive tech might read it.
 * @param props - Component props.
 * @param props.value - The number to count to.
 * @param props.count - Count options.
 * @param props.bump - Pulse on change.
 * @returns The span element.
 */
export function CountUp({ value, count, bump = false, ...rest }: CountUpProps) {
  const ref = useRef<HTMLSpanElement | null>(null);
  const shown = useCountUp(value, count);
  usePop(ref, bump ? value : null);
  return (
    <span ref={ref} dir="ltr" {...rest}>
      {shown}
    </span>
  );
}
