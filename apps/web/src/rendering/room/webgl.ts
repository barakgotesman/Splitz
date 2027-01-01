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
  const cores = typeof navigator === 'undefined' ? 8 : navigator.hardwareConcurrency || 8;
  const memory = typeof navigator === 'undefined' ? 8 : (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 8;
  return cores <= 4 || memory <= 2;
}
