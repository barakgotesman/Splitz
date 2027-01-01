import { BOARD_LAYOUTS } from '@splitz/shared';
import type { BoardId } from '@splitz/shared';

/**
 * Small picture of a board layout. It never mirrors, in Hebrew or English, so both
 * languages see the same squares.
 * @param props - Component props.
 * @param props.board - Which layout to draw.
 * @param props.size - Pixel size of the square svg.
 * @returns The svg element.
 */
export function BoardPreview({ board, size = 32 }: { board: BoardId; size?: number }) {
  const rows = BOARD_LAYOUTS[board];
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 7 7"
      shapeRendering="crispEdges"
      aria-hidden="true"
      direction="ltr"
      data-board={board}
    >
      <rect width="7" height="7" fill="#EDE6FA" />
      {rows.flatMap((row, y) =>
        [...row].map((ch, x) => (ch === '#' ? <rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" fill="#3D3659" /> : null)),
      )}
    </svg>
  );
}
