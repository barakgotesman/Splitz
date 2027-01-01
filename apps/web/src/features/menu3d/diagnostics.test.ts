import { afterEach, describe, expect, it } from 'vitest';
import { RoomBuildError } from '../../rendering/room/buildError';
import { describeFailure, fallbackReason, formatReport, getDiagnostics, recordFallbackReason, recordNote, recordRendererFailure, resetDiagnostics } from './diagnostics';
import type { EnvironmentInfo, GpuInfo } from './diagnostics';

const CAPS = { webgl: true, rendererFailed: false, reducedMotion: false, forcedColors: false };
const ENV: EnvironmentInfo = {
  userAgent: 'TestPhone/1.0',
  hardwareConcurrency: 8,
  deviceMemory: null,
  devicePixelRatio: 2.5,
  screen: [1080, 2400],
  window: [412, 915],
  reducedMotion: false,
  forcedColors: false,
  lowPower: true,
  mobile: true,
};
const GPU: GpuInfo = {
  webgl1: true,
  webgl2: true,
  vendor: 'V',
  renderer: 'R',
  unmaskedVendor: '',
  unmaskedRenderer: 'Mali-G57',
  maxTextureSize: 4096,
  maxTextureImageUnits: 16,
  maxVertexTextureImageUnits: 4,
  maxVaryingVectors: 15,
  fragmentHighp: true,
  maxAnisotropy: 16,
};

describe('fallbackReason', () => {
  it('is null when the room can run', () => {
    expect(fallbackReason(CAPS)).toBeNull();
  });

  it('tells the reasons apart, WebGL first', () => {
    expect(fallbackReason({ ...CAPS, webgl: false, rendererFailed: true })).toBe('webgl-missing');
    expect(fallbackReason({ ...CAPS, rendererFailed: true, reducedMotion: true })).toBe('renderer-failed');
    expect(fallbackReason({ ...CAPS, reducedMotion: true, forcedColors: true })).toBe('reduced-motion');
    expect(fallbackReason({ ...CAPS, forcedColors: true })).toBe('forced-colors');
  });
});

describe('recording', () => {
  afterEach(resetDiagnostics);

  it('keeps the build step and the message of a renderer failure', () => {
    recordRendererFailure(new RoomBuildError('first-render', new TypeError('bad texture')));
    const log = getDiagnostics();
    expect(log.reason).toBe('renderer-failed');
    expect(log.failure?.stage).toBe('first-render');
    expect(log.failure?.message).toBe('TypeError: bad texture');
    expect(log.failure?.stack).toContain('bad texture');
  });

  it('describes a plain error or a string as a runtime failure', () => {
    expect(describeFailure('boom')).toEqual({ stage: 'runtime', message: 'boom', stack: '' });
    expect(describeFailure(new Error('x')).stage).toBe('runtime');
  });

  it('records the fallback reason and notes, and resets', () => {
    recordFallbackReason('webgl-missing');
    recordNote('context lost');
    expect(getDiagnostics()).toMatchObject({ reason: 'webgl-missing', notes: ['context lost'] });
    resetDiagnostics();
    expect(getDiagnostics().reason).toBeNull();
  });
});

describe('formatReport', () => {
  afterEach(resetDiagnostics);

  it('lists the reason, the error, the device and the GPU', () => {
    recordRendererFailure(new RoomBuildError('crowd', new Error('out of memory')));
    recordNote('full scene failed: crowd');
    const text = formatReport(getDiagnostics(), ENV, GPU);
    for (const part of ['Fallback reason: renderer-failed', 'Failed in: crowd', 'Error: Error: out of memory', '- full scene failed: crowd', 'User agent: TestPhone/1.0', 'Device memory (GB): unknown', 'Pixel ratio: 2.5', 'Screen: 1080x2400', 'Window: 412x915', 'Low-power tier: yes', 'Unmasked vendor: not exposed', 'Unmasked renderer: Mali-G57', 'MAX_TEXTURE_SIZE: 4096', 'MAX_VARYING_VECTORS: 15', 'Fragment highp: yes', 'WebGL2: yes']) {
      expect(text).toContain(part);
    }
  });

  it('says so when WebGL is not available, and when the room runs', () => {
    const text = formatReport(getDiagnostics(), ENV, null);
    expect(text).toContain('Fallback reason: none (room is running)');
    expect(text).toContain('WebGL: not available');
    expect(text).not.toContain('MAX_TEXTURE_SIZE');
  });
});
