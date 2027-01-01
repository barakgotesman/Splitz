import type { Match } from '@splitz/shared';
import { seatLabels } from './labels';
import type { Message, Translate } from './labels';
import type { GameController } from './useGameController';
import type { ResolvedGame } from './types';

/**
 * Chooses the one-line hint under the scores: what is happening and what the player should do.
 * @param game - The resolved game.
 * @param controller - The controller state.
 * @param t - Translate function.
 * @returns The message to show.
 */
export function statusMessage(game: ResolvedGame, controller: GameController, t: Translate): Message {
  const { match, viewer, interaction, outcome, canAct, thinking } = controller;
  if (outcome) return { key: 'game.status.over' };
  if (controller.aiFailed) return { key: 'game.ai.failed' };

  if (match.modifier === 'secret-moves') {
    if (controller.revealSeat) {
      const next = controller.revealSeat === 'p1' ? 'p2' : 'p1';
      return { key: 'game.status.revealPass', params: { name: seatLabels(game, next, t).sentence } };
    }
    const submittedViewer = match.state.pending[viewer] !== null;
    if (submittedViewer) {
      const other = viewer === 'p1' ? 'p2' : 'p1';
      return game.seats[other].kind === 'cpu' || thinking
        ? { key: 'game.status.cpuThinking' }
        : { key: 'game.status.secretWaiting', params: { name: seatLabels(game, other, t).sentence } };
    }
    if (!canAct) return { key: 'game.status.cpuThinking' };
    if (interaction.choice) return { key: 'game.status.secretLock' };
    if (interaction.selected) return { key: 'game.status.pickDestination' };
    return { key: 'game.status.secretChoose' };
  }

  if (!canAct) return thinking ? { key: 'game.status.cpuThinking' } : { key: 'game.status.yourTurn' };
  if (interaction.cardMode === 'shield') return { key: 'game.status.pickShield' };
  if (interaction.cardMode === 'block') return { key: 'game.status.pickBlock' };
  if (isExtraSplit(match)) return { key: 'game.status.extraSplit' };
  if (interaction.selected) return { key: 'game.status.pickDestination' };
  if (match.modifier === 'power-cards' && match.state.doubleActive) return { key: 'game.status.doubleArmed' };
  if (game.seats.p1.kind === 'human' && game.seats.p2.kind === 'human') {
    return { key: 'game.status.turnOf', params: { name: seatLabels(game, viewer, t).sentence } };
  }
  return { key: 'game.status.yourTurn' };
}

/**
 * Tells whether the player is in the middle of a Power Cards Double: the extra split is due.
 * @param match - The current match.
 * @returns True when an extra split must be played.
 */
export function isExtraSplit(match: Match): boolean {
  return match.modifier === 'power-cards' && match.state.extraSplitDue;
}
