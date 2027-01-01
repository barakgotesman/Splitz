import { useRef } from 'react';
import type { ReactNode } from 'react';
import { useScreenEntrance, useStagger } from '../motion';

/**
 * Centers a screen in the mobile-first column (390px design width, wider on desktop)
 * with the 16px page margins from the design system. Every screen built on it opens with a short
 * fade-and-rise, and its items marked `data-stagger` come in one after the other (both are skipped
 * under reduced motion, and never block a tap).
 * @param props - Component props.
 * @param props.children - Screen content.
 * @param props.className - Extra classes for the column.
 * @returns The framed content.
 */
export function PageFrame({ children, className = '' }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement | null>(null);
  useScreenEntrance(ref);
  useStagger(ref);
  return (
    <div ref={ref} className={`pad-safe mx-auto min-h-dvh w-full max-w-[480px] flex flex-col gap-gutter-md ${className}`}>
      {children}
    </div>
  );
}
