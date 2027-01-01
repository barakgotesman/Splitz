import { useRef } from 'react';
import type { ReactNode } from 'react';
import { useIdleBob } from '../motion';

/** Props for `IdleBob`. */
export interface IdleBobProps {
  /** Seconds before the first hop, so neighbours do not move in lockstep. */
  readonly phase?: number;
  readonly children: ReactNode;
}

/**
 * Wraps a decorative blob so that it hops gently in place (transform only; paused off screen and under
 * reduced motion).
 * @param props - Component props.
 * @param props.phase - Delay before the first hop.
 * @param props.children - The blob.
 * @returns The wrapper element.
 */
export function IdleBob({ phase = 0, children }: IdleBobProps) {
  const ref = useRef<HTMLSpanElement | null>(null);
  useIdleBob(ref, phase);
  return (
    <span ref={ref} className="inline-flex">
      {children}
    </span>
  );
}
