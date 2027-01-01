import type { ReactNode } from 'react';

/**
 * Centers a screen in the mobile-first column (390px design width, wider on desktop)
 * with the 16px page margins from the design system.
 * @param props - Component props.
 * @param props.children - Screen content.
 * @param props.className - Extra classes for the column.
 * @returns The framed content.
 */
export function PageFrame({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <div className={`pad-safe mx-auto min-h-dvh w-full max-w-[480px] flex flex-col gap-gutter-md ${className}`}>
      {children}
    </div>
  );
}
