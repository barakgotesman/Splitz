import { describe, expect, it } from 'vitest';
import { decideRoomMode } from './fallback';
import type { RoomCapabilities } from './fallback';

const OK: RoomCapabilities = { webgl: true, rendererFailed: false, reducedMotion: false, forcedColors: false };

describe('decideRoomMode', () => {
  it('uses the 3D room when WebGL works and nothing asks for less', () => {
    expect(decideRoomMode(OK)).toBe('room');
  });

  it('falls back to the classic Home without WebGL', () => {
    expect(decideRoomMode({ ...OK, webgl: false })).toBe('classic');
  });

  it('falls back when the renderer threw while starting, even if WebGL was detected', () => {
    expect(decideRoomMode({ ...OK, rendererFailed: true })).toBe('classic');
    expect(decideRoomMode({ ...OK, webgl: false, rendererFailed: true })).toBe('classic');
  });

  it('falls back to the classic Home straight away when the player wants reduced motion', () => {
    expect(decideRoomMode({ ...OK, reducedMotion: true })).toBe('classic');
  });

  it('falls back in forced-colours or high-contrast mode', () => {
    expect(decideRoomMode({ ...OK, forcedColors: true })).toBe('classic');
  });

  it('combines the reasons: any one of them is enough', () => {
    expect(decideRoomMode({ webgl: false, rendererFailed: false, reducedMotion: true, forcedColors: true })).toBe('classic');
  });
});
