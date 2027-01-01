import { BLOB_IDS } from '@splitz/shared';
import type { BlobId, ModifierId, Player, RoomSnapshot } from '@splitz/shared';
import type { SeatedGame, Message, Translate } from '../game/labels';
import { isExtraSplit } from '../game/status';
import type { OnlineController } from './useOnlineController';

/**
 * The blob each seat plays, as the server assigned them. A seat that has left (its blob is gone with
 * it) gets the first blob the other player is not using, so the two always differ on screen.
 * @param snapshot - The room.
 * @returns A blob for each seat.
 */
export function seatBlobs(snapshot: RoomSnapshot): Readonly<Record<Player, BlobId>> {
  /**
   * Finds the blob of a seat that is still in the room.
   * @param seat - The seat.
   * @returns Its blob, or undefined when it left.
   */
  const own = (seat: Player): BlobId | undefined => snapshot.players.find((p) => p.player === seat)?.blob;
  const p1 = own('p1');
  const p2 = own('p2');
  /**
   * Picks a blob that differs from the one in use.
   * @param taken - The blob the other seat plays, if any.
   * @returns The first different blob.
   */
  const free = (taken: BlobId | undefined): BlobId => BLOB_IDS.find((id) => id !== taken) ?? BLOB_IDS[0];
  return { p1: p1 ?? free(p2), p2: p2 ?? free(p1) };
}

/**
 * Describes who sits where in an online room, in the shape the game's label helpers read. Both seats
 * are people; the name is the one they typed, or the seat's role text when a player has left.
 * @param snapshot - The room.
 * @param t - Translate function, for the role text used when a player has left.
 * @returns The seats.
 */
export function onlineSeats(snapshot: RoomSnapshot, t: Translate): SeatedGame {
  /**
   * Describes one seat.
   * @param seat - The seat.
   * @returns Its kind, blob and typed name (the role text when the player left).
   */
  const info = (seat: Player): SeatedGame['seats'][Player] => ({
    kind: 'human',
    blob: seatBlobs(snapshot)[seat],
    name: snapshot.players.find((p) => p.player === seat)?.name ?? t(seat === 'p1' ? 'game.role.p1' : 'game.role.p2'),
  });
  return { seats: { p1: info('p1'), p2: info('p2') } };
}

/**
 * The modifier of the running match, read from the view.
 * @param snapshot - A room with a match.
 * @returns The modifier, or null in the lobby.
 */
export function onlineModifier(snapshot: RoomSnapshot): ModifierId | null {
  return snapshot.view?.modifier ?? null;
}

/**
 * Tells whether the match has not started playing yet, so the modifier reveal should be shown. A
 * reload in the middle of a match goes straight to the board.
 * @param snapshot - A room with a match.
 * @returns True for a match with no moves made.
 */
export function isFreshMatch(snapshot: RoomSnapshot): boolean {
  const view = snapshot.view;
  if (!view || snapshot.phase !== 'playing') return false;
  switch (view.modifier) {
    case 'secret-moves':
      return view.round === 0 && view.submitted.length === 0;
    case 'fog':
      return view.view.turn === 0;
    case 'none':
      return view.state.turn === 0;
    case 'shifting-floor':
      return view.state.game.turn === 0;
    case 'power-cards':
      return view.state.game.turn === 0 && !view.state.cardPlayedThisTurn;
  }
}

/**
 * Chooses the one-line hint under the scores for an online match: whose turn it is and what the
 * player should do. It only reads what the controller already asked the engine.
 * @param controller - The online controller.
 * @param opponentName - How a sentence names the opponent (isolated).
 * @returns The message to show.
 */
export function onlineStatus(controller: OnlineController, opponentName: string): Message {
  const { match, viewer, interaction, outcome, myTurn } = controller;
  if (outcome) return { key: 'game.status.over' };

  if (match.modifier === 'secret-moves') {
    if (match.state.pending[viewer] !== null) return { key: 'game.status.secretWaiting', params: { name: opponentName } };
    if (interaction.choice) return { key: 'game.status.secretLock' };
    if (interaction.selected) return { key: 'game.status.pickDestination' };
    return { key: 'game.status.secretChoose' };
  }

  if (!myTurn) return { key: 'online.game.status.opponentTurn', params: { name: opponentName } };
  if (interaction.cardMode === 'shield') return { key: 'game.status.pickShield' };
  if (interaction.cardMode === 'block') return { key: 'game.status.pickBlock' };
  if (isExtraSplit(match)) return { key: 'game.status.extraSplit' };
  if (interaction.selected) return { key: 'game.status.pickDestination' };
  if (match.modifier === 'power-cards' && match.state.doubleActive) return { key: 'game.status.doubleArmed' };
  return { key: 'game.status.yourTurn' };
}
