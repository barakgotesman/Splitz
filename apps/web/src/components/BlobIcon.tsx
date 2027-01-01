import type { BlobId } from './config';

/** Pixel rectangles of one blob on the 16x16 grid: x, y, width, height, fill. */
type Rects = readonly (readonly [number, number, number, number, string])[];

const BLOB_RECTS: Readonly<Record<BlobId, Rects>> = {
  goop: [
    [7, 1, 2, 2, '#071A12'], [4, 3, 8, 2, '#00C97D'], [3, 5, 10, 7, '#05FFA1'],
    [5, 6, 2, 2, '#071A12'], [9, 6, 2, 2, '#071A12'], [6, 9, 4, 2, '#071A12'],
  ],
  blaze: [
    [3, 2, 2, 2, '#FFC700'], [7, 1, 2, 3, '#FFC700'], [11, 2, 2, 2, '#FFC700'], [3, 4, 10, 8, '#FF2A6D'],
    [4, 6, 3, 1, '#120208'], [9, 6, 3, 1, '#120208'], [5, 7, 2, 2, '#FFFFFF'], [9, 7, 2, 2, '#FFFFFF'],
    [6, 10, 4, 1, '#120208'],
  ],
  zap: [
    [4, 3, 8, 9, '#FFC700'], [2, 5, 12, 6, '#FFC700'], [4, 6, 3, 1, '#1A1300'], [9, 6, 3, 1, '#1A1300'],
    [5, 9, 6, 1, '#1A1300'],
  ],
  plum: [
    [5, 2, 6, 3, '#5C6BFF'], [4, 5, 8, 7, '#5C6BFF'], [3, 8, 10, 5, '#5C6BFF'], [4, 7, 3, 2, '#FFFFFF'],
    [9, 7, 3, 2, '#FFFFFF'], [4, 7, 3, 1, '#090B24'], [9, 7, 3, 1, '#090B24'], [7, 10, 2, 2, '#090B24'],
  ],
};

/**
 * Pixel-art blob from the Stitch setup screen (16x16 grid), decorative.
 * @param props - Component props.
 * @param props.blob - Which blob to draw.
 * @param props.size - Pixel size of the square svg.
 * @returns The svg element.
 */
export function BlobIcon({ blob, size = 40 }: { blob: BlobId; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" shapeRendering="crispEdges" aria-hidden="true" className="shrink-0">
      {BLOB_RECTS[blob].map(([x, y, w, h, fill], i) => (
        <rect key={i} x={x} y={y} width={w} height={h} fill={fill} />
      ))}
    </svg>
  );
}
