import { BLOB_SPRITES } from '../rendering/blobSprites';
import type { BlobId } from '../storage';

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
      {BLOB_SPRITES[blob].map(([x, y, w, h, fill], i) => (
        <rect key={i} x={x} y={y} width={w} height={h} fill={fill} />
      ))}
    </svg>
  );
}
