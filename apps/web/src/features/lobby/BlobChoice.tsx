import type { BlobId, RoomPlayer } from '@splitz/shared';
import { useI18n } from '../../i18n';
import { isolate } from '../game/labels';
import { BlobPicker } from '../setup/ChoiceGroups';
import { BLOB_KEYS } from '../setup/config';

/** Props for `BlobChoice`. */
export interface BlobChoiceProps {
  /** My seat. */
  readonly me: RoomPlayer;
  /** The other seat, when someone sits there; its blob cannot be picked. */
  readonly opponent: RoomPlayer | null;
  /** Called with the blob I tap. */
  readonly onChange: (blob: BlobId) => void;
}

/**
 * The lobby's compact blob picker for my own seat. The other player's blob is disabled with the
 * "taken by" text, so two players can never hold the same character.
 * @param props - Component props.
 * @param props.me - My seat.
 * @param props.opponent - The other seat, if any.
 * @param props.onChange - Called when I pick a blob.
 * @returns The picker section.
 */
export function BlobChoice({ me, opponent, onChange }: BlobChoiceProps) {
  const { t } = useI18n();
  const disabled: Partial<Record<BlobId, string>> = opponent
    ? { [opponent.blob]: t('setup2p.blobTaken', { blob: t(BLOB_KEYS[opponent.blob].name), player: isolate(opponent.name) }) }
    : {};
  return (
    <section aria-labelledby="blob-title" className="flex flex-col gap-gutter-sm">
      <h2 id="blob-title" className="font-title text-title-md text-on-surface">
        {t('lobby.blob.title')}
      </h2>
      <BlobPicker
        variant="compact"
        value={me.blob}
        onChange={onChange}
        disabled={disabled}
        accentClass={me.player === 'p1' ? 'bg-primary text-on-primary' : 'bg-secondary text-on-secondary'}
      />
    </section>
  );
}
