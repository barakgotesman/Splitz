import { describe, expect, it } from 'vitest';
import { makeSnapshot } from '../../api-client/fakeSocket';
import { seatBlobs } from './onlineView';

describe('seatBlobs', () => {
  it('uses the blobs the server gave each seat', () => {
    const snapshot = makeSnapshot({
      players: [
        { player: 'p1', name: 'A', connected: true, isHost: true, blob: 'zap' },
        { player: 'p2', name: 'B', connected: true, isHost: false, blob: 'plum' },
      ],
    });
    expect(seatBlobs(snapshot)).toEqual({ p1: 'zap', p2: 'plum' });
  });

  it('gives a seat that has left a blob different from the one still seated', () => {
    const snapshot = makeSnapshot({
      players: [{ player: 'p1', name: 'A', connected: true, isHost: true, blob: 'goop' }],
    });
    const blobs = seatBlobs(snapshot);
    expect(blobs.p1).toBe('goop');
    expect(blobs.p2).not.toBe('goop');
  });
});
