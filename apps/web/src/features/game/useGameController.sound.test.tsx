// @vitest-environment jsdom
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import type { SoundCue, SoundPlayer } from '../../services/audio';
import { computeAiAction } from '../../workers';
import type { AiEngine } from '../../workers';
import { resolveGame } from './gameSetup';
import { useGameController } from './useGameController';

/**
 * A player that records the ids it is asked to play.
 * @returns The player and the list.
 */
function recorder(): { audio: SoundPlayer; ids: string[] } {
  const ids: string[] = [];
  const audio: SoundPlayer = {
    play: (id) => void ids.push(id),
    playCues: (cues: readonly SoundCue[]) => cues.forEach((cue) => ids.push(cue.id)),
  };
  return { audio, ids };
}

const engine: AiEngine = {
  choose: (request) => Promise.resolve(computeAiAction({ ...request, id: 1 })),
  dispose: () => undefined,
};

describe('useGameController sounds', () => {
  afterEach(cleanup);

  it('plays a full exchange: select, move, the computer replies, your turn; a dead tap is refused', async () => {
    const { audio, ids } = recorder();
    const game = resolveGame({ mode: 'cpu', blob: 'goop', difficulty: 'easy', board: 'open-floor', modifier: 'none' }, 11);
    const { result } = renderHook(() =>
      useGameController({ game, engine, paused: false, audio, timings: { thinkMs: 1, followUpMs: 1, noticeMs: 50 } }),
    );
    act(() => result.current.tapCell({ row: 3, col: 3 }));
    expect(ids).toEqual(['invalid']);
    ids.length = 0;
    act(() => result.current.tapCell({ row: 0, col: 0 }));
    act(() => result.current.tapCell({ row: 1, col: 1 }));
    expect(ids).toEqual(['piece_select', 'move_split']);
    await waitFor(() => expect(ids).toContain('your_turn'));
    expect(ids.indexOf('your_turn')).toBeGreaterThan(1);
  });

  it('plays the lose jingle once when the human forfeits against the computer', () => {
    const { audio, ids } = recorder();
    const game = resolveGame({ mode: 'cpu', blob: 'goop', difficulty: 'easy', board: 'open-floor', modifier: 'none' }, 11);
    const { result, rerender } = renderHook(() => useGameController({ game, engine, paused: false, audio }));
    act(() => result.current.forfeit('p1'));
    rerender();
    expect(ids.filter((id) => id === 'lose')).toHaveLength(1);
  });
});
