'use client';

import { useEffect, useRef, useState } from 'react';
import type { AuthUser } from '@/api/types';
import { getLeaderboard } from '@/service/questionsService';
import { gameText } from './gameText';
import { recordGuestGame, type GuestGameRecord } from './guestStats';
import styles from './GuestSavePrompt.module.css';

const text = gameText.guestPrompt;
const REPEAT_NUDGE_FROM_GAMES = 3;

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
  const startedAsGuestAtStart = useRef(startedAsGuest);
  const hasRecorded = useRef(false);
  const [record, setRecord] = useState<GuestGameRecord | null>(null);
  const [rank, setRank] = useState<Rank | null>(null);

  useEffect(() => {
    if (!startedAsGuestAtStart.current || hasRecorded.current) return;
    hasRecorded.current = true;
    setRecord(recordGuestGame(modeId, points));
  }, [modeId, points]);

  useEffect(() => {
    if (!startedAsGuestAtStart.current || !hasLeaderboard) return;
    let isCurrent = true;
    void getLeaderboard(modeId)
      .then((entries) => {
        if (!isCurrent) return;
        const better = entries.filter((entry) => entry.score > points).length;
        setRank({ position: better + 1, total: entries.length });
      })
      .catch(() => undefined);
    return () => {
      isCurrent = false;
    };
  }, [modeId, points, hasLeaderboard]);

  if (user) {
    if (!startedAsGuestAtStart.current) return null;
    return (
      <aside className={styles.prompt} role="status">
        <strong className={styles.title}>{text.loggedInTitle(user.username)}</strong>
        <p className={styles.description}>{text.accountLinkPending}</p>
      </aside>
    );
  }

  const nudgeGames = record && record.games >= REPEAT_NUDGE_FROM_GAMES ? record.games : null;

  return (
    <aside className={styles.prompt} aria-label={text.badge}>
      <span className={styles.badge}>{text.badge}</span>
      <strong className={styles.title}>{text.title}</strong>
      <p className={styles.description}>{nudgeGames !== null ? text.repeatNudge(nudgeGames) : text.description}</p>

      {record && (
        <dl className={styles.stats}>
          <div className={styles.stat}>
            <dt>{text.gamesLabel}</dt>
            <dd>{record.games}</dd>
          </div>
          <div className={styles.stat}>
            <dt>{text.bestLabel}</dt>
            <dd>
              {record.best}
              {record.isNewRecord && <span className={styles.record}>{text.newRecord}</span>}
            </dd>
          </div>
          {rank && (
            <div className={styles.stat}>
              <dt>{text.rankLabel}</dt>
              <dd>{rank.total === 0 ? text.emptyLeaderboard : text.rank(rank.position)}</dd>
            </div>
          )}
        </dl>
      )}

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
