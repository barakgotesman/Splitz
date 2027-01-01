/** Which blob to draw. */
export type BlobKind = 'goop' | 'poppy';

/**
 * Pixel-art blob mascot (16x16 grid), decorative.
 * @param props - Component props.
 * @param props.kind - `goop` (mint) or `poppy` (cherry).
 * @param props.size - Pixel size of the square svg.
 * @returns The svg element.
 */
export function PixelBlob({ kind, size = 48 }: { kind: BlobKind; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" shapeRendering="crispEdges" aria-hidden="true">
      {kind === 'goop' ? (
        <>
          <rect x="7" y="1" width="2" height="2" fill="#05FFA1" />
          <rect x="4" y="3" width="8" height="2" fill="#00C97D" />
          <rect x="3" y="5" width="10" height="7" fill="#05FFA1" />
          <rect x="2" y="7" width="12" height="5" fill="#05FFA1" />
          <rect x="4" y="12" width="8" height="2" fill="#00C97D" />
          <rect x="5" y="6" width="2" height="2" fill="#071A12" />
          <rect x="9" y="6" width="2" height="2" fill="#071A12" />
          <rect x="6" y="9" width="4" height="2" fill="#071A12" />
        </>
      ) : (
        <>
          <rect x="3" y="2" width="2" height="2" fill="#FFC700" />
          <rect x="7" y="1" width="2" height="3" fill="#FFC700" />
          <rect x="11" y="2" width="2" height="2" fill="#FFC700" />
          <rect x="3" y="4" width="10" height="8" fill="#FF2A6D" />
          <rect x="2" y="6" width="12" height="6" fill="#FF2A6D" />
          <rect x="4" y="12" width="8" height="2" fill="#D9044B" />
          <rect x="4" y="6" width="3" height="1" fill="#120208" />
          <rect x="9" y="6" width="3" height="1" fill="#120208" />
          <rect x="5" y="7" width="2" height="2" fill="#FFFFFF" />
          <rect x="9" y="7" width="2" height="2" fill="#FFFFFF" />
          <rect x="6" y="10" width="4" height="1" fill="#120208" />
        </>
      )}
    </svg>
  );
}
