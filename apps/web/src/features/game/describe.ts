import type { Coord } from '@splitz/shared';
import type { CellScene } from '../../rendering';
import type { BlobId } from '../../storage';
import type { Translate } from './labels';
import { coordLabel } from './viewModel';

/**
 * Describes one square for screen readers and the keyboard cursor: its name (B3) and what is on it.
 * @param cell - The square as drawn.
 * @param at - Where it is.
 * @param ownBlob - The blob of the player who is looking, to tell "your piece" from "enemy piece".
 * @param t - Translate function.
 * @returns For example `B3: your piece, can split here`.
 */
export function describeSquare(cell: CellScene, at: Coord, ownBlob: BlobId, t: Translate): string {
  const parts: string[] = [];
  if (cell.terrain === 'wall') parts.push(t('game.cell.wall'));
  else if (cell.terrain === 'fog') parts.push(t('game.cell.fog'));
  else if (cell.piece) {
    parts.push(t(cell.piece.blob === ownBlob ? 'game.cell.own' : 'game.cell.enemy'));
    if (cell.piece.shielded) parts.push(t('game.cell.shielded'));
  } else parts.push(t('game.cell.empty'));

  if (cell.highlight === 'selected') parts.push(t('game.cell.selected'));
  if (cell.highlight === 'split') parts.push(t('game.cell.split'));
  if (cell.highlight === 'jump') parts.push(t('game.cell.jump'));
  if (cell.highlight === 'target') parts.push(t('game.cell.target'));
  if (cell.mark === 'collapse') parts.push(t('game.cell.collapse'));
  if (cell.mark === 'open') parts.push(t('game.cell.open'));
  if (cell.mark === 'spared') parts.push(t('game.cell.spared'));
  if (cell.overlay.type === 'collision') parts.push(t('game.cell.collision'));
  return `${coordLabel(at)}: ${parts.join(', ')}`;
}
