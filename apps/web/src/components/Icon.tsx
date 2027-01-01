/**
 * Material Symbols glyph, drawn from the bundled font. Decorative: hidden from screen readers.
 * @param props - Component props.
 * @param props.name - Ligature name, for example `volume_up`.
 * @param props.className - Extra classes (size and color).
 * @returns The icon element.
 */
export function Icon({ name, className = '' }: { name: string; className?: string }) {
  return (
    <span className={`material-symbols-outlined text-title-lg ${className}`} aria-hidden="true">
      {name}
    </span>
  );
}
