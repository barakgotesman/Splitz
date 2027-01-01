import { isLowPower, isMobileDevice } from '../../rendering/room/webgl';
import type { EnvironmentInfo, GpuInfo } from './diagnostics';

/**
 * Asks a throwaway WebGL context about the graphics card. It never touches the room's own canvas,
 * so it works even when the room failed to start.
 * @returns The facts, or null when no WebGL context can be made.
 */
export function collectGpuInfo(): GpuInfo | null {
  try {
    const canvas = document.createElement('canvas');
    const gl2 = canvas.getContext('webgl2');
    const gl = (gl2 ?? canvas.getContext('webgl') ?? canvas.getContext('experimental-webgl')) as WebGLRenderingContext | WebGL2RenderingContext | null;
    if (!gl) return null;
    const debug = gl.getExtension('WEBGL_debug_renderer_info');
    const aniso = gl.getExtension('EXT_texture_filter_anisotropic');
    const highp = gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER, gl.HIGH_FLOAT);
    return {
      webgl2: Boolean(gl2),
      webgl1: Boolean(document.createElement('canvas').getContext('webgl')),
      vendor: String(gl.getParameter(gl.VENDOR)),
      renderer: String(gl.getParameter(gl.RENDERER)),
      unmaskedVendor: debug ? String(gl.getParameter(debug.UNMASKED_VENDOR_WEBGL)) : '',
      unmaskedRenderer: debug ? String(gl.getParameter(debug.UNMASKED_RENDERER_WEBGL)) : '',
      maxTextureSize: Number(gl.getParameter(gl.MAX_TEXTURE_SIZE)),
      maxTextureImageUnits: Number(gl.getParameter(gl.MAX_TEXTURE_IMAGE_UNITS)),
      maxVertexTextureImageUnits: Number(gl.getParameter(gl.MAX_VERTEX_TEXTURE_IMAGE_UNITS)),
      maxVaryingVectors: Number(gl.getParameter(gl.MAX_VARYING_VECTORS)),
      fragmentHighp: highp ? highp.precision > 0 : null,
      maxAnisotropy: aniso ? Number(gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT)) : null,
    };
  } catch {
    return null;
  }
}

/**
 * Reads the device and the player's settings for the report.
 * @returns The environment facts.
 */
export function collectEnvironment(): EnvironmentInfo {
  const nav = navigator as Navigator & { deviceMemory?: number };
  /**
   * Tests a media query.
   * @param query - The query.
   * @returns Whether it matches.
   */
  const matches = (query: string): boolean => window.matchMedia?.(query).matches ?? false;
  return {
    userAgent: nav.userAgent,
    hardwareConcurrency: nav.hardwareConcurrency ?? null,
    deviceMemory: nav.deviceMemory ?? null,
    devicePixelRatio: window.devicePixelRatio || 1,
    screen: [window.screen.width, window.screen.height],
    window: [window.innerWidth, window.innerHeight],
    reducedMotion: matches('(prefers-reduced-motion: reduce)'),
    forcedColors: matches('(forced-colors: active)') || matches('(prefers-contrast: more)'),
    lowPower: isLowPower(),
    mobile: isMobileDevice(),
  };
}
