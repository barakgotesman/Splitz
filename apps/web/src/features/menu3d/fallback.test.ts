import { describe, expect, it } from 'vitest';
import { decideRoomMode } from './fallback';

describe('decideRoomMode', () => {
  it('uses the 3D room when WebGL works', () => {
    expect(decideRoomMode({ webgl: true, rendererFailed: false })).toBe('room');
  });

  it('falls back to the classic Home without WebGL', () => {
    expect(decideRoomMode({ webgl: false, rendererFailed: false })).toBe('classic');
  });

  it('falls back when the renderer threw while starting, even if WebGL was detected', () => {
    expect(decideRoomMode({ webgl: true, rendererFailed: true })).toBe('classic');
    expect(decideRoomMode({ webgl: false, rendererFailed: true })).toBe('classic');
  });
});
