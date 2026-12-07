'use client';

import { useEffect, useState } from 'react';
import type { AuthUser } from '@/api/types';
import { getLeaderboard } from '@/service/questionsService';
import { gameText } from './gameText';
import styles from './GuestSavePrompt.module.css';

const text = gameText.guestPrompt;
type GuestSavePromptProps = {
  modeId: number;
  points: number;
  hasLeaderboard: boolean;
  user: AuthUser | null;
  startedAsGuest: boolean;
  onRegister: () => void;
  onLogin: () => void;
};

type Rank = { position: number; total: number };

function GuestSavePrompt({
  modeId,
  points,
  hasLeaderboard,
  user,
  startedAsGuest,
  onRegister,
  onLogin,
}: GuestSavePromptProps) {
  const [rank, setRank] = useState<Rank | null>(null);
  const [rankError, setRankError] = useState<string | null>(null);

  useEffect(() => {
    if (!startedAsGuest || !hasLeaderboard) return;
    let isCurrent = true;
    void getLeaderboard(modeId)
      .then((entries) => {
        if (!isCurrent) return;
        const better = entries.filter((entry) => entry.score > points).length;
        setRank({ position: better + 1, total: entries.length });
      })
      .catch((error: unknown) => {
        if (isCurrent) {
          setRankError(error instanceof Error ? error.message : gameText.errors.unknown);
        }
      });
    return () => {
      isCurrent = false;
    };
  }, [modeId, points, hasLeaderboard, startedAsGuest]);

  if (user) {
    if (!startedAsGuest) return null;
    return (
      <aside className={styles.prompt} role="status">
        <strong className={styles.title}>{text.loggedInTitle(user.username)}</strong>
        <p className={styles.description}>{text.accountLinkPending}</p>
      </aside>
    );
  }

  if (!startedAsGuest) return null;

  return (
    <aside className={styles.prompt} aria-label={text.badge}>
      <span className={styles.badge}>{text.badge}</span>
      <strong className={styles.title}>{text.title}</strong>
      <p className={styles.description}>{text.description}</p>

      <dl className={styles.stats}>
        <div className={styles.stat}>
          <dt>{text.scoreLabel}</dt>
          <dd>{points.toLocaleString('sl-SI')}</dd>
        </div>
        {rank && (
          <div className={styles.stat}>
            <dt>{text.rankLabel}</dt>
            <dd>{rank.total === 0 ? text.emptyLeaderboard : text.rank(rank.position)}</dd>
          </div>
        )}
      </dl>
      {rankError && <p role="alert">{rankError}</p>}

      <div className={styles.actions}>
        <button type="button" className={styles.primary} onClick={onRegister}>
          {text.register}
        </button>
        <button type="button" className={styles.secondary} onClick={onLogin}>
          {text.login}
        </button>
      </div>
    </aside>
  );
}

export default GuestSavePrompt;
