// @vitest-environment jsdom
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { createMatch } from '@splitz/shared';
import type { Action, ModifierId } from '@splitz/shared';
import { afterEach, describe, expect, it } from 'vitest';
import { computeAiAction } from '../../workers';
import type { AiEngine, AiRequest } from '../../workers';
import { resolveGame } from './gameSetup';
import type { ResolvedGame } from './types';
import { useGameController } from './useGameController';

const FAST = { thinkMs: 1, followUpMs: 1, noticeMs: 50 };

/**
 * An engine standing in for the worker: it runs the same computation in-thread and records the requests.
 * @param calls - Receives every request.
 * @returns The fake engine.
 */
function localEngine(calls: AiRequest[] = []): AiEngine {
  let id = 0;
  return {
    choose: (request) => {
      id += 1;
      const full: AiRequest = { ...request, id };
      calls.push(full);
      return Promise.resolve(computeAiAction(full));
    },
    dispose: () => undefined,
  };
}

/**
 * Creates a vs-computer game.
 * @param modifier - The modifier.
 * @returns The resolved game.
 */
function cpuGame(modifier: ModifierId): ResolvedGame {
  return resolveGame({ mode: 'cpu', blob: 'goop', difficulty: 'easy', board: 'open-floor', modifier }, 11);
}

describe('useGameController', () => {
  afterEach(cleanup);

  it('starts with the human to move and nothing selected', () => {
    const { result } = renderHook(() => useGameController({ game: cpuGame('none'), engine: localEngine(), paused: false, timings: FAST }));
    expect(result.current.viewer).toBe('p1');
    expect(result.current.canAct).toBe(true);
    expect(result.current.thinking).toBe(false);
    expect(result.current.scores).toEqual({ p1: 2, p2: 2 });
  });

  it('plays a human move, then asks the AI and applies its reply', async () => {
    const calls: AiRequest[] = [];
    const { result } = renderHook(() => useGameController({ game: cpuGame('none'), engine: localEngine(calls), paused: false, timings: FAST }));
    act(() => result.current.tapCell({ row: 0, col: 0 }));
    expect(result.current.interaction.selected).toEqual({ row: 0, col: 0 });
    // Legal destinations are highlighted: a split (distance 1) and a jump (distance 2).
    expect(result.current.scene.cells[8]?.highlight).toBe('split');
    expect(result.current.scene.cells[16]?.highlight).toBe('jump');
    act(() => result.current.tapCell({ row: 1, col: 1 }));
    expect(result.current.scores.p1).toBe(3);
    expect(result.current.thinking).toBe(true);
    expect(result.current.canAct).toBe(false);
    await waitFor(() => expect(result.current.canAct).toBe(true));
    expect(calls).toHaveLength(1);
    expect(calls[0]).toMatchObject({ player: 'p2', difficulty: 'easy' });
    expect(result.current.match.modifier === 'none' && result.current.match.state.turn).toBe(2);
  });

  it('does not let the human act while the computer is due, or while paused', () => {
    const { result, rerender } = renderHook((props: { paused: boolean }) =>
      useGameController({ game: cpuGame('none'), engine: localEngine(), paused: props.paused, timings: FAST }), { initialProps: { paused: true } });
    act(() => result.current.tapCell({ row: 0, col: 0 }));
    expect(result.current.interaction.selected).toBeNull();
    rerender({ paused: false });
    expect(result.current.canAct).toBe(true);
  });

  it('never asks the AI while paused', async () => {
    const calls: AiRequest[] = [];
    const game = cpuGame('secret-moves');
    renderHook(() => useGameController({ game, engine: localEngine(calls), paused: true, timings: FAST }));
    await new Promise((resolve) => setTimeout(resolve, 30));
    expect(calls).toHaveLength(0);
  });

  it('Power Cards: a card does not end the turn, only one card per turn, and Block walls a square', () => {
    const { result } = renderHook(() => useGameController({ game: cpuGame('power-cards'), engine: localEngine(), paused: false, timings: FAST }));
    expect(result.current.cardsAvailable).toEqual({ shield: true, block: true, double: true });
    act(() => result.current.pressCard('block'));
    expect(result.current.interaction.cardMode).toBe('block');
    act(() => result.current.tapCell({ row: 3, col: 3 }));
    expect(result.current.scene.cells[24]?.terrain).toBe('wall');
    expect(result.current.canAct).toBe(true);
    expect(result.current.cardsAvailable).toEqual({ shield: false, block: false, double: false });
    expect(result.current.notice?.event).toEqual({ type: 'card', player: 'p1', card: 'block' });
  });

  it('Power Cards: Double gives an extra split and then the turn ends', async () => {
    const { result } = renderHook(() => useGameController({ game: cpuGame('power-cards'), engine: localEngine(), paused: false, timings: FAST }));
    act(() => result.current.pressCard('double'));
    act(() => result.current.tapCell({ row: 0, col: 0 }));
    act(() => result.current.tapCell({ row: 1, col: 1 }));
    // The extra split is due: only splits are offered, and it is still the human's turn.
    expect(result.current.canAct).toBe(true);
    expect(result.current.legal.every((m) => Math.max(Math.abs(m.from.row - m.to.row), Math.abs(m.from.col - m.to.col)) === 1)).toBe(true);
    act(() => result.current.tapCell({ row: 1, col: 1 }));
    act(() => result.current.tapCell({ row: 1, col: 2 }));
    expect(result.current.scores.p1).toBe(4);
    expect(result.current.thinking).toBe(true);
    await waitFor(() => expect(result.current.canAct).toBe(true));
  });

  it('Power Cards: Shield needs an own piece as target', () => {
    const { result } = renderHook(() => useGameController({ game: cpuGame('power-cards'), engine: localEngine(), paused: false, timings: FAST }));
    act(() => result.current.pressCard('shield'));
    act(() => result.current.tapCell({ row: 3, col: 3 }));
    expect(result.current.interaction.cardMode).toBe('shield');
    act(() => result.current.tapCell({ row: 0, col: 0 }));
    expect(result.current.interaction.cardMode).toBeNull();
    expect(result.current.scene.cells[0]?.piece?.shielded).toBe(true);
  });

  it('Secret Moves: the human locks in, the AI submits hidden, then both moves are revealed', async () => {
    const calls: AiRequest[] = [];
    const { result } = renderHook(() => useGameController({ game: cpuGame('secret-moves'), engine: localEngine(calls), paused: false, timings: FAST }));
    act(() => result.current.tapCell({ row: 0, col: 0 }));
    act(() => result.current.tapCell({ row: 1, col: 1 }));
    // Choosing does not play: the move waits for the lock-in, and a ghost shows it.
    expect(result.current.scores.p1).toBe(2);
    expect(result.current.scene.cells[8]?.overlay.type).toBe('ghost');
    act(() => result.current.lockIn());
    await waitFor(() => expect(result.current.notice?.event.type).toBe('reveal'));
    expect(result.current.scores.p1).toBeGreaterThanOrEqual(3);
    expect(result.current.scene.cells.filter((c) => c.overlay.type === 'reveal').length).toBeGreaterThan(0);
    // The view the human gets never holds the computer's pending choice.
    expect(JSON.stringify(result.current.view)).not.toContain('pending');
  });

  it('Secret Moves: a human action does not cancel the computer\'s pending choice', async () => {
    const calls: AiRequest[] = [];
    const { result } = renderHook(() => useGameController({ game: cpuGame('secret-moves'), engine: localEngine(calls), paused: false, timings: { ...FAST, thinkMs: 20 } }));
    act(() => result.current.tapCell({ row: 0, col: 0 }));
    act(() => result.current.tapCell({ row: 1, col: 1 }));
    act(() => result.current.lockIn());
    await waitFor(() => expect(result.current.notice?.event.type).toBe('reveal'));
    // One request for the first round, even though the human acted while it was pending.
    expect(calls.filter((c) => c.match.modifier === 'secret-moves' && c.match.state.round === 0)).toHaveLength(1);
  });

  it('Fog: the human sees only its own view, with hidden squares', () => {
    const { result } = renderHook(() => useGameController({ game: cpuGame('fog'), engine: localEngine(), paused: false, timings: FAST }));
    expect(result.current.view.modifier).toBe('fog');
    expect(result.current.scene.cells.some((c) => c.terrain === 'fog')).toBe(true);
    expect(result.current.scores.p2).toBeNull();
  });

  it('Shifting Floor: exposes marks through the scene after four moves', async () => {
    const { result } = renderHook(() => useGameController({ game: cpuGame('shifting-floor'), engine: localEngine(), paused: false, timings: FAST }));
    const moves: [number, number, number, number][] = [[0, 0, 1, 1], [1, 1, 1, 2]];
    for (const [fr, fc, tr, tc] of moves) {
      act(() => result.current.tapCell({ row: fr, col: fc }));
      act(() => result.current.tapCell({ row: tr, col: tc }));
      await waitFor(() => expect(result.current.canAct).toBe(true));
    }
    expect(result.current.scene.cells.filter((c) => c.mark === 'collapse' || c.mark === 'open' || c.mark === 'spared').length).toBeGreaterThan(0);
  });

  it('plays a whole match to the end and reports the outcome', async () => {
    const { result } = renderHook(() => useGameController({ game: cpuGame('none'), engine: localEngine(), paused: false, timings: { thinkMs: 0, followUpMs: 0, noticeMs: 5 } }));
    for (let i = 0; i < 400 && !result.current.outcome; i++) {
      if (result.current.canAct) {
        const move = result.current.legal[0];
        if (move) {
          act(() => result.current.tapCell(move.from));
          act(() => result.current.tapCell(move.to));
        }
      } else {
        await act(async () => {
          await new Promise((resolve) => setTimeout(resolve, 2));
        });
      }
    }
    const outcome = result.current.outcome;
    expect(outcome).not.toBeNull();
    expect(outcome?.p1).toBe(result.current.scores.p1);
    expect(result.current.canAct).toBe(false);
  }, 20000);

  it('forfeit ends the match with the opponent winning', () => {
    const { result } = renderHook(() => useGameController({ game: cpuGame('none'), engine: localEngine(), paused: false, timings: FAST }));
    act(() => result.current.forfeit('p1'));
    expect(result.current.outcome).toEqual({ winner: 'p2', p1: 2, p2: 2 });
    expect(result.current.canAct).toBe(false);
  });

  it('shows an error and can retry when the engine fails', async () => {
    let fail = true;
    const engine: AiEngine = {
      choose: (request) =>
        fail ? Promise.reject(new Error('boom')) : Promise.resolve(computeAiAction({ ...request, id: 1 }) as Action),
      dispose: () => undefined,
    };
    const { result } = renderHook(() => useGameController({ game: cpuGame('none'), engine, paused: false, timings: FAST }));
    act(() => result.current.tapCell({ row: 0, col: 0 }));
    act(() => result.current.tapCell({ row: 1, col: 1 }));
    await waitFor(() => expect(result.current.aiFailed).toBe(true));
    fail = false;
    act(() => result.current.retryAi());
    await waitFor(() => expect(result.current.canAct).toBe(true));
    expect(result.current.aiFailed).toBe(false);
  });

  it('starts from the shared engine match for the chosen modifier', () => {
    const game = cpuGame('power-cards');
    const { result } = renderHook(() => useGameController({ game, engine: localEngine(), paused: false, timings: FAST }));
    expect(result.current.match).toEqual(createMatch('power-cards', game.board));
  });

  describe('same-device Secret Moves', () => {
    /**
     * Creates a two-player Secret Moves game.
     * @returns The resolved game.
     */
    const twoPlayerGame = (): ResolvedGame =>
      resolveGame(
        { mode: '2p', names: { p1: 'Dana', p2: 'Lior' }, blobs: { p1: 'goop', p2: 'poppy' }, board: 'open-floor', modifier: 'secret-moves' },
        5,
      );

    it('lets the player who locks in last see the reveal before the device is handed over', () => {
      const { result } = renderHook(() => useGameController({ game: twoPlayerGame(), engine: localEngine(), paused: false, timings: FAST }));
      // Player 1 takes the device, picks and locks in.
      act(() => result.current.acknowledgeHandover());
      act(() => result.current.tapCell({ row: 0, col: 0 }));
      act(() => result.current.tapCell({ row: 1, col: 1 }));
      act(() => result.current.lockIn());
      // Player 2 gets the hand-over, then picks and locks in.
      expect(result.current.viewer).toBe('p2');
      expect(result.current.handover).toBe(true);
      act(() => result.current.acknowledgeHandover());
      act(() => result.current.tapCell({ row: 0, col: 6 }));
      act(() => result.current.tapCell({ row: 1, col: 5 }));
      act(() => result.current.lockIn());
      // The round is resolved, and player 2 keeps the screen to see both moves: no hand-over yet.
      expect(result.current.match.modifier === 'secret-moves' && result.current.match.state.round).toBe(1);
      expect(result.current.revealSeat).toBe('p2');
      expect(result.current.viewer).toBe('p2');
      expect(result.current.handover).toBe(false);
      expect(result.current.canAct).toBe(false);
      expect(result.current.scene.cells.some((cell) => cell.overlay?.type === 'reveal')).toBe(true);
      // Passing on hands the device to player 1, who sees the reveal too before playing round 2.
      act(() => result.current.finishReveal());
      expect(result.current.revealSeat).toBeNull();
      expect(result.current.viewer).toBe('p1');
      expect(result.current.handover).toBe(true);
      act(() => result.current.acknowledgeHandover());
      expect(result.current.canAct).toBe(true);
      expect(result.current.scene.cells.some((cell) => cell.overlay?.type === 'reveal')).toBe(true);
    });
  });
});
