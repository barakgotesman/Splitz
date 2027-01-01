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
