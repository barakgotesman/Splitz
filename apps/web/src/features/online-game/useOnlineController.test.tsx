// @vitest-environment jsdom
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { legalMoves } from '@splitz/shared';
import type { Action, Match } from '@splitz/shared';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Result } from '../../api-client';
import { matchFromView } from './matchFromView';
import { matchAfter, snapshotFor } from './testSnapshots';
import type { MatchSnapshot } from './testSnapshots';
import { useOnlineController } from './useOnlineController';

const OK: Result = { ok: true, value: undefined };

/**
 * Renders the controller for a snapshot with a recording send function.
 * @param snapshot - The seat's snapshot.
 * @param reply - What the server answers to an action.
 * @param offline - Whether the socket is down.
 * @returns The hook result and the recorded actions.
 */
function setup(snapshot: MatchSnapshot, reply: Result = OK, offline = false) {
  const sent: Action[] = [];
  const sendAction = vi.fn((action: Action) => {
    sent.push(action);
    return Promise.resolve(reply);
  });
  const hook = renderHook((props: { snapshot: MatchSnapshot }) => useOnlineController({ ...props, offline, sendAction, noticeMs: 30 }), {
    initialProps: { snapshot },
  });
  return { hook, sent, sendAction };
}

describe('matchFromView', () => {
  it('gives the same legal moves as the real match for full-information modifiers', () => {
    for (const modifier of ['none', 'shifting-floor', 'power-cards'] as const) {
      const real = matchAfter(modifier);
      const rebuilt = matchFromView(snapshotFor(real, 'p1').view);
      expect(legalMoves(rebuilt, 'p1')).toEqual(legalMoves(real, 'p1'));
    }
  });

  it('never carries the opponent secret choice', () => {
    const real = matchAfter('secret-moves', [['p2', { type: 'move', move: { from: { row: 6, col: 0 }, to: { row: 5, col: 1 } } }]]);
    const rebuilt = matchFromView(snapshotFor(real, 'p1').view);
    if (rebuilt.modifier !== 'secret-moves') throw new Error('wrong modifier');
    expect(rebuilt.state.pending.p1).toBeNull();
    expect(rebuilt.state.pending.p2).toBe('none');
    expect(JSON.stringify(snapshotFor(real, 'p1').view)).not.toContain('"row":5,"col":1');
  });
});

describe('useOnlineController', () => {
  afterEach(cleanup);

  it('lets the player to move select a piece and send the move', async () => {
    const { hook, sent } = setup(snapshotFor(matchAfter('none'), 'p1'));
    expect(hook.result.current.canAct).toBe(true);
    expect(hook.result.current.scores).toEqual({ p1: 2, p2: 2 });
    act(() => hook.result.current.tapCell({ row: 0, col: 0 }));
    expect(hook.result.current.interaction.selected).toEqual({ row: 0, col: 0 });
    act(() => hook.result.current.tapCell({ row: 1, col: 1 }));
    expect(sent).toEqual([{ type: 'move', move: { from: { row: 0, col: 0 }, to: { row: 1, col: 1 } } }]);
    // While the action is on its way nothing else can be sent.
    await waitFor(() => expect(hook.result.current.sending).toBe(false));
  });

  it("does nothing on the opponent's turn", () => {
    const { hook, sent } = setup(snapshotFor(matchAfter('none'), 'p2'));
    expect(hook.result.current.myTurn).toBe(false);
    expect(hook.result.current.canAct).toBe(false);
    expect(hook.result.current.legal).toEqual([]);
    act(() => hook.result.current.tapCell({ row: 0, col: 6 }));
    expect(sent).toEqual([]);
    expect(hook.result.current.interaction.selected).toBeNull();
  });

  it('does not send while the connection is down', () => {
    const { hook, sent } = setup(snapshotFor(matchAfter('none'), 'p1'), OK, true);
    expect(hook.result.current.myTurn).toBe(true);
    expect(hook.result.current.canAct).toBe(false);
    act(() => hook.result.current.tapCell({ row: 0, col: 0 }));
    expect(sent).toEqual([]);
  });

  it('shows the error code when the server refuses an action', async () => {
    const { hook } = setup(snapshotFor(matchAfter('none'), 'p1'), { ok: false, code: 'invalid_action' });
    act(() => hook.result.current.tapCell({ row: 0, col: 0 }));
    act(() => hook.result.current.tapCell({ row: 1, col: 1 }));
    await waitFor(() => expect(hook.result.current.error).toBe('invalid_action'));
  });

  it('moves on to the next turn when a new snapshot arrives', () => {
    const first = matchAfter('none');
    const { hook } = setup(snapshotFor(first, 'p2'));
    expect(hook.result.current.myTurn).toBe(false);
    const second: Match = matchAfter('none', [['p1', { type: 'move', move: { from: { row: 0, col: 0 }, to: { row: 1, col: 1 } } }]]);
    hook.rerender({ snapshot: snapshotFor(second, 'p2') });
    expect(hook.result.current.myTurn).toBe(true);
    expect(hook.result.current.scores).toEqual({ p1: 3, p2: 2 });
  });

  it('Secret Moves: locks in a hidden choice, then waits for the opponent', () => {
    const { hook, sent } = setup(snapshotFor(matchAfter('secret-moves'), 'p1'));
    act(() => hook.result.current.tapCell({ row: 0, col: 0 }));
    act(() => hook.result.current.tapCell({ row: 1, col: 1 }));
    expect(sent).toEqual([]);
    expect(hook.result.current.interaction.choice).toEqual({ from: { row: 0, col: 0 }, to: { row: 1, col: 1 } });
    act(() => hook.result.current.lockIn());
    expect(sent).toEqual([{ type: 'move', move: { from: { row: 0, col: 0 }, to: { row: 1, col: 1 } } }]);

    const locked = matchAfter('secret-moves', [['p1', { type: 'move', move: { from: { row: 0, col: 0 }, to: { row: 1, col: 1 } } }]]);
    hook.rerender({ snapshot: snapshotFor(locked, 'p1') });
    expect(hook.result.current.canAct).toBe(false);
    expect(hook.result.current.myTurn).toBe(false);
  });

  it('Secret Moves: a resolved round brings a reveal notice that fades', async () => {
    const before = matchAfter('secret-moves');
    const { hook } = setup(snapshotFor(before, 'p1'));
    const after = matchAfter('secret-moves', [
      ['p1', { type: 'move', move: { from: { row: 0, col: 0 }, to: { row: 1, col: 1 } } }],
      ['p2', { type: 'move', move: { from: { row: 0, col: 6 }, to: { row: 1, col: 5 } } }],
    ]);
    hook.rerender({ snapshot: snapshotFor(after, 'p1') });
    expect(hook.result.current.notice?.event.type).toBe('reveal');
    await waitFor(() => expect(hook.result.current.notice).toBeNull());
  });

  it('Fog: uses only the fogged view, hides the opponent count and moves inside the sight', () => {
    const { hook } = setup(snapshotFor(matchAfter('fog'), 'p1'));
    expect(hook.result.current.view.modifier).toBe('fog');
    expect(hook.result.current.scores).toEqual({ p1: 2, p2: null });
    expect(hook.result.current.scene.cells.some((cell) => cell.terrain === 'fog')).toBe(true);
    expect(hook.result.current.legal.length).toBeGreaterThan(0);
    for (const move of hook.result.current.legal) {
      expect(hook.result.current.scene.cells[move.to.row * 7 + move.to.col]?.terrain).not.toBe('fog');
    }
  });

  it('Power Cards: Shield waits for a target', () => {
    const { hook, sent } = setup(snapshotFor(matchAfter('power-cards'), 'p1'));
    expect(hook.result.current.cardsAvailable).toEqual({ shield: true, block: true, double: true });
    act(() => hook.result.current.pressCard('shield'));
    expect(hook.result.current.interaction.cardMode).toBe('shield');
    act(() => hook.result.current.tapCell({ row: 0, col: 0 }));
    expect(sent).toEqual([{ type: 'card', play: { card: 'shield', at: { row: 0, col: 0 } } }]);
  });

  it('Power Cards: Double is sent at once', () => {
    const { hook, sent } = setup(snapshotFor(matchAfter('power-cards'), 'p1'));
    act(() => hook.result.current.pressCard('double'));
    expect(sent).toEqual([{ type: 'card', play: { card: 'double' } }]);
  });

  it('reports the outcome of a finished match and allows no action', () => {
    const snap = snapshotFor(matchAfter('none'), 'p1', { phase: 'finished', result: { winner: 'p1', reason: 'forfeit', leaver: { player: 'p2', name: 'Dana' } } });
    const { hook, sent } = setup(snap);
    expect(hook.result.current.canAct).toBe(false);
    act(() => hook.result.current.tapCell({ row: 0, col: 0 }));
    expect(sent).toEqual([]);
  });
});
