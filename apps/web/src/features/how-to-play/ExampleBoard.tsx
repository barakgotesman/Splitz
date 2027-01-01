import { HOW_TO_PLAY_CONFIG } from './config';
import type { ExampleRows } from './examples';

const CELL_CLASSES: Readonly<Record<string, string>> = {
  '.': 'fill-surface-dim',
  '#': 'fill-outline',
  a: 'fill-[#05FFA1] stroke-primary',
  S: 'fill-[#05FFA1] stroke-arcade-cobalt',
  b: 'fill-[#FF2A6D] stroke-secondary',
  w: 'fill-tertiary-container stroke-tertiary',
  o: 'fill-outline-variant stroke-outline',
  p: 'fill-surface-container-highest stroke-outline-variant',
  F: 'fill-inverse-surface',
};

/**
 * One cell of an example board.
 * @param props - Component props.
 * @param props.code - Cell code (see `ExampleRows`).
 * @param props.x - Column index.
 * @param props.y - Row index.
 * @returns The svg group for the cell.
 */
function ExampleCell({ code, x, y }: { code: string; x: number; y: number }) {
  const size = HOW_TO_PLAY_CONFIG.cellSize;
  const inset = 0.5;
  const dashed = code === 'w' || code === 'o';
  const shielded = code === 'S';
  return (
    <g>
      <rect
        x={x * size + inset}
        y={y * size + inset}
        width={size - inset * 2}
        height={size - inset * 2}
        rx={1}
        strokeWidth={shielded ? 1.6 : 0.8}
        strokeDasharray={dashed ? '2 1.5' : undefined}
        className={`${CELL_CLASSES[code] ?? CELL_CLASSES['.']} transition-colors duration-200 ease-out`}
      />
      {code === 'p' && (
        <text x={x * size + size / 2} y={y * size + size / 2 + 2.5} textAnchor="middle" fontSize={7} className="fill-outline font-label">
          ?
        </text>
      )}
    </g>
  );
}

/**
 * A tiny board still drawn as SVG. Purely presentational: it only paints the cell codes it is given.
 * It never mirrors in RTL, so both languages see the same squares.
 * @param props - Component props.
 * @param props.rows - One string per row, one character per cell.
 * @param props.label - Screen-reader label; the board is hidden from assistive tech when omitted.
 * @returns The svg element.
 */
export function ExampleBoard({ rows, label }: { rows: ExampleRows; label?: string }) {
  const size = HOW_TO_PLAY_CONFIG.cellSize;
  const cols = Math.max(...rows.map((r) => r.length));
  return (
    <svg
      width={cols * HOW_TO_PLAY_CONFIG.cellPx}
      height={rows.length * HOW_TO_PLAY_CONFIG.cellPx}
      viewBox={`0 0 ${cols * size} ${rows.length * size}`}
      shapeRendering="crispEdges"
      className="shrink-0 border-2 border-outline rounded-sm bg-surface-dim"
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      {rows.flatMap((row, y) =>
        [...row].map((code, x) => <ExampleCell key={`${x}-${y}`} code={code} x={x} y={y} />),
      )}
    </svg>
  );
}
