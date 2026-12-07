'use client';

import Link from 'next/link';
import { challengeNumber, type DailyRecord } from './dailyStorage';
import { formatCountdown, formatPoints, gameText } from './gameText';
import styles from './DailyHomeCard.module.css';

type DailyHomeCardProps = {
  dateKey: string;
  record: DailyRecord | null;
  alreadyPlayed: boolean;
  remainingMs: number | null;
  isLoading: boolean;
  onStart: () => void;
};

const CalendarIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <rect x="3.5" y="5" width="17" height="15.5" rx="3" />
    <path d="M3.5 10h17M8 3v4M16 3v4" />
  </svg>
);

export default function DailyHomeCard({ dateKey, record, alreadyPlayed, remainingMs, isLoading, onStart }: DailyHomeCardProps) {
  const text = gameText.dailyPage;
  const countdown = remainingMs === null ? '--:--:--' : formatCountdown(remainingMs);
  const hasPlayed = record !== null || alreadyPlayed;

  return (
    <section className={styles.card} aria-label={text.title}>
      <span className={styles.icon}>
        <CalendarIcon />
      </span>
      <div className={styles.body}>
        <p className={styles.meta}>
          <span>{text.numberLabel(challengeNumber(dateKey))}</span>
          {hasPlayed && <span className={styles.badge}>{text.playedBadge}</span>}
        </p>
        <p className={styles.title}>{hasPlayed ? text.homeCard.playedTitle : text.homeCard.pendingTitle}</p>
        <p className={styles.note}>
          {record
            ? text.resultSummary(record.points, record.correct, record.total).replace(
                String(record.points),
                formatPoints(record.points),
              )
            : hasPlayed
              ? text.alreadyPlayed
              : text.unplayedSummary(10)}
        </p>
        <p className={styles.countdownRow}>
          <span>{hasPlayed ? text.countdownLabel : text.endsInLabel}</span>
          <span className={styles.countdown} role="timer" aria-live="off">
            {countdown}
          </span>
        </p>
      </div>
      {hasPlayed ? (
        <Link href="/daily" className={styles.action}>
          {text.viewResults}
        </Link>
      ) : (
        <button type="button" className={styles.action} disabled={isLoading} onClick={onStart}>
          {isLoading ? text.loadingAction : text.startAction}
        </button>
      )}
    </section>
  );
}
