import { useRef } from 'react';
import type { Player } from '@splitz/shared';
import { BlobIcon, CountUp } from '../../components';
import { useI18n } from '../../i18n';
import { usePop } from '../../motion';
import type { BlobId } from '../../storage';
import type { SeatLabels } from './labels';
import type { Scores } from './viewModel';

/** Props for `ScoreBar`. */
export interface ScoreBarProps {
  readonly labels: Readonly<Record<Player, SeatLabels>>;
  readonly blobs: Readonly<Record<Player, BlobId>>;
  readonly scores: Scores;
  /** Seats that are to act now. */
  readonly active: readonly Player[];
  /** Seats that have locked in a hidden choice (Secret Moves). */
  readonly locked: readonly Player[];
}

const ACTIVE_STYLE: Readonly<Record<Player, string>> = {
  p1: 'bg-primary text-on-primary shadow-lip-sm',
  p2: 'bg-secondary text-on-secondary shadow-lip-sm',
};

/**
 * One player's score card, as in the Stitch HUD: blob, role, name and piece count.
 * The active card is filled with the player's color.
 * @param props - Component props.
 * @param props.seat - Which seat.
 * @param props.labels - Texts of the seat.
 * @param props.blob - The seat's blob.
 * @param props.score - Piece count, or null when hidden (Fog).
 * @param props.active - Whether the seat is to act.
 * @param props.locked - Whether the seat has locked in a hidden choice.
 * @returns The card element.
 */
function ScoreCard({
  seat,
  labels,
  blob,
  score,
  active,
  locked,
}: {
  seat: Player;
  labels: SeatLabels;
  blob: BlobId;
  score: number | null;
  active: boolean;
  locked: boolean;
}) {
  const { t } = useI18n();
  const title = labels.typed ? <bdi>{labels.title}</bdi> : labels.title;
  const cardRef = useRef<HTMLDivElement | null>(null);
  // A brief pulse when the card becomes the active one (the turn changed to this player).
  usePop(cardRef, active, { when: Boolean, scale: 1.04 });
  return (
    <div
      ref={cardRef}
      data-testid={`score-${seat}`}
      data-active={active}
      className={`p-gutter-sm border-2 border-outline rounded-md flex items-center justify-between gap-gutter-xs min-w-0 ${
        active ? ACTIVE_STYLE[seat] : 'bg-surface-container-lowest text-on-surface'
      }`}
    >
      <div className="flex items-center gap-gutter-xs min-w-0">
        <BlobIcon blob={blob} size={28} />
        <div className="flex flex-col min-w-0">
          <span className={`font-label text-label-sm [overflow-wrap:anywhere] ${active ? '' : 'text-on-surface-variant'}`}>
            {locked ? t('game.score.locked') : active ? `${labels.role} · ${t('game.score.turn')}` : labels.role}
          </span>
          <span className="font-title text-title-md leading-tight [overflow-wrap:anywhere]">{title}</span>
        </div>
      </div>
      {score === null ? (
        <span className="font-mono text-mono-lg tabular-nums" aria-label={t('game.score.aria', { name: labels.title, n: t('game.score.hidden') })}>
          ?
        </span>
      ) : (
        <CountUp
          value={score}
          bump
          className="font-mono text-mono-lg tabular-nums"
          aria-label={t('game.score.aria', { name: labels.title, n: score })}
        />
      )}
    </div>
  );
}

/**
 * The top HUD: both players' score cards.
 * @param props - Component props.
 * @param props.labels - Labels of both seats.
 * @param props.blobs - Blob of each seat.
 * @param props.scores - Piece counts.
 * @param props.active - Seats to act.
 * @param props.locked - Seats that locked in a choice.
 * @returns The HUD element.
 */
export function ScoreBar({ labels, blobs, scores, active, locked }: ScoreBarProps) {
  return (
    <div className="grid grid-cols-2 gap-gutter-sm">
      {(['p1', 'p2'] as const).map((seat) => (
        <ScoreCard
          key={seat}
          seat={seat}
          labels={labels[seat]}
          blob={blobs[seat]}
          score={scores[seat]}
          active={active.includes(seat) && !locked.includes(seat)}
          locked={locked.includes(seat)}
        />
      ))}
    </div>
  );
}
