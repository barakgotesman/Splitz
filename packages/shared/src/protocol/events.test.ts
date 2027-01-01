import { describe, expect, it } from 'vitest';
import { generateRoomCode, parsePlayerName, parseRoomCode } from './room';
import { parseClientPayload } from './events';
import { createRng } from '../engine/rng';
import { ROOM_CONFIG } from '../config';

describe('client payload validation', () => {
  it('accepts well-formed events', () => {
    expect(parseClientPayload('room:create', { name: 'Dana' })).toEqual({ name: 'Dana' });
    expect(parseClientPayload('room:settings', { board: 'random', modifier: 'fog' })).not.toBeNull();
    expect(
      parseClientPayload('game:action', {
        action: { type: 'move', move: { from: { row: 0, col: 0 }, to: { row: 1, col: 1 } } },
      }),
    ).not.toBeNull();
    expect(parseClientPayload('game:action', { action: { type: 'card', play: { card: 'double' } } })).not.toBeNull();
    expect(parseClientPayload('game:action', { action: { type: 'card', play: { card: 'block', at: { row: 3, col: 3 } } } })).not.toBeNull();
    expect(parseClientPayload('game:action', { action: { type: 'pass' } })).not.toBeNull();
    expect(parseClientPayload('emote:send', { emote: 'gg' })).toEqual({ emote: 'gg' });
    expect(parseClientPayload('room:leave', {})).toEqual({});
    expect(parseClientPayload('room:create', { name: 'Dana', blob: 'plum' })).toEqual({ name: 'Dana', blob: 'plum' });
    expect(parseClientPayload('room:join', { code: 'ABCDE', name: 'Ori', blob: 'zap' })).not.toBeNull();
    expect(parseClientPayload('room:blob', { blob: 'poppy' })).toEqual({ blob: 'poppy' });
  });

  it('rejects malformed, hostile and unknown data', () => {
    expect(parseClientPayload('room:create', { name: 42 })).toBeNull();
    expect(parseClientPayload('room:create', { name: 'x'.repeat(65) })).toBeNull();
    expect(parseClientPayload('room:create', { name: 'Dana', admin: true })).toBeNull();
    expect(parseClientPayload('room:create', null)).toBeNull();
    expect(parseClientPayload('room:create', { name: 'Dana', blob: 'lava' })).toBeNull();
    expect(parseClientPayload('room:blob', { blob: 'lava' })).toBeNull();
    expect(parseClientPayload('room:blob', {})).toBeNull();
    expect(parseClientPayload('room:blob', { blob: 'zap', extra: 1 })).toBeNull();
    expect(parseClientPayload('room:settings', { board: 'lava', modifier: 'fog' })).toBeNull();
    expect(parseClientPayload('room:settings', { board: 'gates', modifier: 'lava' })).toBeNull();
    expect(parseClientPayload('emote:send', { emote: 'free text here' })).toBeNull();
    expect(parseClientPayload('room:resume', { token: '' })).toBeNull();
    expect(
      parseClientPayload('game:action', { action: { type: 'move', move: { from: { row: 0, col: 0 }, to: { row: 7, col: 0 } } } }),
    ).toBeNull();
    expect(
      parseClientPayload('game:action', { action: { type: 'move', move: { from: { row: 0.5, col: 0 }, to: { row: 1, col: 0 } } } }),
    ).toBeNull();
    expect(parseClientPayload('game:action', { action: { type: 'card', play: { card: 'nuke' } } })).toBeNull();
    expect(parseClientPayload('game:action', { action: { type: 'pass', extra: 1 } })).toBeNull();
  });
});

describe('room codes and names', () => {
  it('generates 5-character codes without lookalikes', () => {
    const rng = createRng(3);
    for (let i = 0; i < 300; i++) {
      const code = generateRoomCode(rng);
      expect(code).toHaveLength(ROOM_CONFIG.codeLength);
      expect(code).toMatch(/^[A-HJ-NP-Z2-9]+$/);
      expect(code).not.toMatch(/[01OI]/);
    }
  });

  it('parses codes case-insensitively and rejects the rest', () => {
    expect(parseRoomCode(' ab2cd ')).toBe('AB2CD');
    expect(parseRoomCode('AB2C')).toBeNull();
    expect(parseRoomCode('AB2C0')).toBeNull();
    expect(parseRoomCode('ABIC1')).toBeNull();
    expect(parseRoomCode('AB2C-')).toBeNull();
  });

  it('accepts 1-12 character names in either language and rejects the rest', () => {
    expect(parsePlayerName('  Dana  ')).toBe('Dana');
    expect(parsePlayerName('דנה')).toBe('דנה');
    expect(parsePlayerName('א'.repeat(12))).not.toBeNull();
    expect(parsePlayerName('א'.repeat(13))).toBeNull();
    expect(parsePlayerName('   ')).toBeNull();
    expect(parsePlayerName('a   b')).toBe('a b');
  });
});
