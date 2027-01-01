/**
 * Checks whether the browser can create a WebGL context, using a throwaway canvas.
 * @returns True when WebGL is available.
 */
export function detectWebGL(): boolean {
  try {
    const probe = document.createElement('canvas');
    return Boolean(probe.getContext('webgl2') ?? probe.getContext('webgl'));
  } catch {
    return false;
  }
}

/**
 * A rough check for slower phones and laptops: few cores or little memory. The room then builds
 * fewer people and leaves out the light beams and dust.
 * @returns True on a low-power device.
 */
export function isLowPower(): boolean {
  // `?tier=low` forces the light room, to test it on a fast machine.
  if (typeof location !== 'undefined' && new URLSearchParams(location.search).get('tier') === 'low') return true;
  const cores = typeof navigator === 'undefined' ? 8 : navigator.hardwareConcurrency || 8;
  const memory = typeof navigator === 'undefined' ? 8 : (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 8;
  return cores <= 4 || memory <= 2;
}

/**
 * A rough check for phones and tablets (touch first, small screens), where the room draws with less
 * anti-aliasing and smaller textures.
 * @returns True on a mobile device.
 */
export function isMobileDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) || (typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches);
}

/**
 * The biggest canvas texture the room may make: what the graphics card supports, and no more than
 * 2048 on a mobile device.
 * @param maxTextureSize - `MAX_TEXTURE_SIZE` reported by the context.
 * @returns The limit in pixels.
 */
export function textureLimit(maxTextureSize: number): number {
  const cap = isMobileDevice() ? 2048 : 4096;
  return Math.max(256, Math.min(maxTextureSize || cap, cap));
}
