import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { Link } from 'react-router-dom';

/** Visual flavors from the Stitch button component. */
export type ButtonVariant = 'primary' | 'secondary' | 'gold' | 'surface';

const VARIANT_CLASSES: Readonly<Record<ButtonVariant, string>> = {
  primary: 'bg-primary text-on-primary hover:bg-primary-container focus-visible:outline-primary',
  secondary: 'bg-secondary text-on-secondary hover:bg-secondary-container focus-visible:outline-secondary',
  gold: 'bg-tertiary-container text-on-tertiary-container hover:bg-surface-bright focus-visible:outline-tertiary',
  surface: 'bg-surface-container-lowest text-on-surface hover:bg-surface-container-high focus-visible:outline-primary',
};

const BASE =
  'min-h-[48px] min-w-[48px] px-gutter-lg py-gutter-md border-2 border-outline rounded shadow-lip ' +
  'active:translate-y-[2px] active:shadow-lip-pressed focus-visible:outline-2 focus-visible:outline-offset-2 ' +
  'transition-transform duration-75 ease-out inline-flex items-center justify-center gap-gutter-sm cursor-pointer ' +
  'font-label text-label-lg disabled:opacity-60 disabled:cursor-not-allowed disabled:shadow-none';

/**
 * Builds the class list of an arcade button.
 * @param variant - Visual flavor.
 * @param extra - Extra classes.
 * @returns The joined class string.
 */
export function buttonClasses(variant: ButtonVariant, extra = ''): string {
  return `${BASE} ${VARIANT_CLASSES[variant]} ${extra}`;
}

/** Props for `ArcadeButton`. */
export interface ArcadeButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'className'> {
  readonly variant?: ButtonVariant;
  /** When set the button renders as a router link. */
  readonly to?: string;
  readonly className?: string;
  /** True to opt out of the shared click sound. */
  readonly silent?: boolean;
  readonly children: ReactNode;
}

/**
 * Chunky microswitch button with the hard lip shadow. Renders a link when `to` is given.
 * @param props - Component props.
 * @param props.variant - Visual flavor.
 * @param props.to - Router path; renders a link when set.
 * @param props.className - Extra classes.
 * @param props.silent - True to opt out of the shared click sound (played by the audio provider).
 * @param props.children - Button content.
 * @returns The button or link element.
 */
export function ArcadeButton({ variant = 'primary', to, className = '', silent = false, children, ...rest }: ArcadeButtonProps) {
  if (to) {
    return (
      <Link to={to} data-sfx={silent ? 'none' : 'tap'} className={buttonClasses(variant, className)}>
        {children}
      </Link>
    );
  }
  return (
    <button type="button" data-sfx={silent ? 'none' : 'tap'} className={buttonClasses(variant, className)} {...rest}>
      {children}
    </button>
  );
}
