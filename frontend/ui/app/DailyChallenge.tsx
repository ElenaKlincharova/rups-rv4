'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import PageHeader from './PageHeader';
import { formatCountdown, gameText } from './gameText';
import styles from './pages.module.css';

const msUntilNextDay = () => {
  const now = new Date();
  const nextMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  return nextMidnight.getTime() - now.getTime();
};

export default function DailyChallenge() {
  const [remainingMs, setRemainingMs] = useState<number | null>(null);

  useEffect(() => {
    const tick = () => setRemainingMs(msUntilNextDay());
    tick();
    const interval = setInterval(tick, 1000);
    return () => clearInterval(interval);
  }, []);

  const text = gameText.dailyPage;

  return (
    <>
      <PageHeader eyebrow={text.eyebrow} title={text.title} description={text.description} />
      <section className={styles.card}>
        <p className={styles.cardLabel}>{text.countdownLabel}</p>
        <p className={styles.countdown} role="timer" aria-live="off">
          {remainingMs === null ? '--:--:--' : formatCountdown(remainingMs)}
        </p>
        <p className={styles.cardNote}>{text.notAvailable}</p>
        <Link href="/" className={styles.primaryLink}>
          {text.mapAction}
        </Link>
      </section>
    </>
  );
}
