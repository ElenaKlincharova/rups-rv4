'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import { getDailyRanking } from '@/service/dailyService';
import type { ChallengeSummary } from '@/api/apiChallengeService';
import {
  acceptChallenge,
  createChallenge,
  declineChallenge,
  getChallenges,
} from '@/service/challengeService';
import { challengeNumber } from './dailyStorage';
import { formatCountdown, formatPoints, gameText } from './gameText';
import { useDailyStatus } from './useDailyStatus';
import styles from './DailyChallenge.module.css';
import type { DailyRanking, DailyRankingEntry } from '@/api/types';
import { useAuth } from './AuthProvider';

const QUESTIONS_PER_DAY = 10;

const SwordsIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M14.5 17.5 3 6V3h3l11.5 11.5M13 19l6-6M16 16l4 4M19 21l2-2" />
    <path d="M14.5 6.5 18 3h3v3l-3.5 3.5M5 14l4 4M7 17l-3 3M3 19l2 2" />
  </svg>
);

export default function DailyChallenge() {
  const text = gameText.dailyPage;
  const auth = useAuth();
  const userId = auth.user?.id;
  const daily = useDailyStatus(userId);
  const [challenges, setChallenges] = useState<ChallengeSummary[]>([]);
  const [challengesLoading, setChallengesLoading] = useState(true);
  const [challengeError, setChallengeError] = useState<string | null>(null);
  const [busyChallengeId, setBusyChallengeId] = useState<string | null>(null);
  const [isSubmittingChallenge, setIsSubmittingChallenge] = useState(false);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [opponent, setOpponent] = useState('');
  const [ranking, setRanking] = useState<DailyRanking | null>(null);
  const [rankingError, setRankingError] = useState<string | null>(null);

  const loadChallenges = useCallback(async () => {
    if (!userId) {
      setChallenges([]);
      setChallengesLoading(false);
      setChallengeError(null);
      return;
    }

    setChallengesLoading(true);
    try {
      setChallenges(await getChallenges());
      setChallengeError(null);
    } catch (error) {
      setChallengeError(error instanceof Error ? error.message : gameText.errors.unknown);
    } finally {
      setChallengesLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    if (!userId) return;
    let active = true;

    getChallenges()
      .then((data) => {
        if (active) {
          setChallenges(data);
          setChallengeError(null);
        }
      })
      .catch((error: unknown) => {
        if (active) {
          setChallengeError(error instanceof Error ? error.message : gameText.errors.unknown);
        }
      })
      .finally(() => {
        if (active) setChallengesLoading(false);
      });

    return () => {
      active = false;
    };
  }, [userId]);

  useEffect(() => {
    let isCurrent = true;
    getDailyRanking()
      .then((data) => {
        if (!isCurrent) return;
        setRanking(data);
        setRankingError(null);
      })
      .catch((error: unknown) => {
        if (isCurrent) setRankingError(error instanceof Error ? error.message : gameText.errors.unknown);
      });
    return () => {
      isCurrent = false;
    };
  }, [auth.user?.id, daily.record]);

  const total = ranking?.questionCount ?? QUESTIONS_PER_DAY;
  const record = ranking?.me
    ? { points: ranking.me.score, correct: ranking.me.correctAnswers, total }
    : daily.record;

  const rows = useMemo<DailyRankingEntry[]>(() => {
    if (!ranking) return [];
    const me = ranking.me;
    if (!me || !auth.user || ranking.entries.some((entry) => entry.isMe)) return ranking.entries;
    return [...ranking.entries, { ...me, username: auth.user.username, isMe: true }];
  }, [ranking, auth.user]);

  const received = useMemo(
    () => challenges.filter((challenge) => challenge.opponentId === userId && (challenge.status === 'pending' || challenge.status === 'accepted')),
    [challenges, userId],
  );
  const sent = useMemo(
    () => challenges.filter((challenge) => challenge.challengerId === userId && (challenge.status === 'pending' || challenge.status === 'accepted')),
    [challenges, userId],
  );
  const finished = useMemo(
    () => challenges.filter((challenge) => challenge.status === 'finished'),
    [challenges],
  );

  const submitChallenge = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const username = opponent.trim();
    if (!username || !userId) return;

    setIsSubmittingChallenge(true);
    setChallengeError(null);
    try {
      await createChallenge(username);
      setOpponent('');
      setIsFormOpen(false);
      await loadChallenges();
    } catch (error) {
      setChallengeError(error instanceof Error ? error.message : gameText.errors.unknown);
    } finally {
      setIsSubmittingChallenge(false);
    }
  };

  const respondToChallenge = async (
    challengeId: string,
    action: typeof acceptChallenge | typeof declineChallenge,
  ) => {
    setBusyChallengeId(challengeId);
    setChallengeError(null);
    try {
      await action(challengeId);
      await loadChallenges();
    } catch (error) {
      setChallengeError(error instanceof Error ? error.message : gameText.errors.unknown);
    } finally {
      setBusyChallengeId(null);
    }
  };

  const createdAtLabel = (createdAt: string) =>
    new Date(createdAt).toLocaleString('sl-SI', { dateStyle: 'medium', timeStyle: 'short' });

  const duels = text.duels;
  const countdown = daily.remainingMs === null ? '--:--:--' : formatCountdown(daily.remainingMs);

  return (
    <div className={styles.page}>
      <section className={styles.hero}>
        <div className={styles.heroText}>
          <p className={styles.metaRow}>
            <span className={styles.eyebrow}>
              {daily.ready ? text.numberLabel(challengeNumber(daily.dateKey)) : text.eyebrow}
            </span>
            {daily.ready && (
              <span className={daily.alreadyPlayed ? styles.badgeSuccess : styles.badgeInfo}>
                {daily.alreadyPlayed ? text.playedBadge : text.availableBadge}
              </span>
            )}
          </p>
          <h1 className={styles.title}>{text.challengeTitle}</h1>
          <p className={styles.description}>{text.description}</p>
        </div>

        <div className={styles.scoreBox}>
          <div className={styles.scoreTop}>
            <span className={styles.scoreLabel}>{record ? text.resultLabel : text.unplayedLabel}</span>
            {record && <span className={styles.correctSummary}>{text.correctSummary(record.correct, record.total)}</span>}
          </div>
          <div className={styles.scoreMain}>
            <span className={styles.bigScore}>
              {record ? formatPoints(record.points) : daily.alreadyPlayed ? '—' : text.unplayedSummary(QUESTIONS_PER_DAY)}
            </span>
            {record && ranking?.me && (
              <span className={styles.rank}>{text.rankOf(ranking.me.rank, ranking.participants)}</span>
            )}
          </div>
          {!record && daily.alreadyPlayed && <p className={styles.placeholder}>{text.alreadyPlayed}</p>}
          {!record && daily.ready && !daily.alreadyPlayed && (
            <Link href="/?daily=1" className={styles.primaryLink}>
              {text.startAction}
            </Link>
          )}
          <div className={styles.countdownRow}>
            <span>{record ? text.countdownLabel : text.endsInLabel}</span>
            <span className={styles.countdown} role="timer" aria-live="off">
              {countdown}
            </span>
          </div>
        </div>
      </section>
      {daily.error && <p className={styles.placeholder} role="alert">{daily.error}</p>}

      <section aria-labelledby="daily-comparison">
        <div className={styles.sectionHead}>
          <h2 id="daily-comparison" className={styles.sectionTitle}>
            {text.comparisonTitle}
          </h2>
          {record && ranking && <span className={styles.mono}>{text.participants(ranking.participants)}</span>}
        </div>
        {!record ? (
          <p className={styles.placeholder}>{daily.ready ? text.comparisonLocked : text.comparisonLoading}</p>
        ) : rankingError ? (
          <p className={styles.placeholder} role="alert">{rankingError}</p>
        ) : !ranking ? (
          <p className={styles.placeholder}>{text.comparisonLoading}</p>
        ) : (
          <>
            {!ranking.me && <p className={styles.placeholder}>{text.guestNote}</p>}
            {rows.length === 0 ? (
              <p className={styles.placeholder}>{text.rankingEmpty}</p>
            ) : (
              <div className={styles.tableWrap}>
                <table className={styles.table}>
                  <thead>
                    <tr>
                      <th scope="col">{text.columns.rank}</th>
                      <th scope="col">{text.columns.student}</th>
                      <th scope="col" className={styles.right}>{text.columns.correct}</th>
                      <th scope="col" className={styles.right}>{text.columns.points}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((row) => (
                      <tr key={`${row.rank}-${row.username}`} className={row.isMe ? styles.me : undefined}>
                        <td className={`${styles.mono} ${row.rank === 1 ? styles.firstPlace : ''}`}>
                          {String(row.rank).padStart(2, '0')}
                        </td>
                        <td className={styles.student}>
                          {row.username}
                          {row.isMe && ` (${text.youSuffix})`}
                        </td>
                        <td className={`${styles.mono} ${styles.right} ${row.rank === 1 ? styles.topRank : ''}`}>
                          {row.correctAnswers} / {total}
                        </td>
                        <td className={`${styles.mono} ${styles.right}`}>{formatPoints(row.score)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
      </section>

      <section aria-labelledby="daily-duels">
        <div className={styles.duelsHead}>
          <div>
            <h2 id="daily-duels" className={styles.sectionTitle}>{duels.title}</h2>
            <p className={styles.subtitle}>{duels.subtitle}</p>
          </div>
          <button
            type="button"
            className={styles.sendButton}
            aria-expanded={isFormOpen}
            onClick={() => {
              if (!userId) {
                auth.openAuthDialog();
                return;
              }
              setIsFormOpen((open) => !open);
            }}
          >
            <SwordsIcon />
            {duels.sendAction}
          </button>
        </div>

        {challengeError && <p className={styles.placeholder} role="alert">{challengeError}</p>}
        {!userId && <p className={styles.placeholder}>{duels.loginToChallenge}</p>}
        {isFormOpen && userId && (
          <form className={styles.form} onSubmit={(event) => void submitChallenge(event)}>
            <label className={styles.field}>
              <span>{duels.opponentLabel}</span>
              <input
                autoComplete="off"
                required
                maxLength={50}
                value={opponent}
                onChange={(event) => setOpponent(event.target.value)}
              />
            </label>
            <div className={styles.formActions}>
              <button type="submit" className={styles.primaryButton} disabled={isSubmittingChallenge}>
                {isSubmittingChallenge ? text.loadingAction : duels.send}
              </button>
              <button type="button" className={styles.secondaryButton} onClick={() => setIsFormOpen(false)}>
                {duels.cancel}
              </button>
            </div>
          </form>
        )}

        <div className={styles.columns}>
          <div>
            <h3 className={styles.columnTitle}>{duels.received(received.length)}</h3>
            <div className={styles.stack}>
              {challengesLoading && userId ? (
                <p className={styles.empty}>{text.loading}</p>
              ) : received.length === 0 ? (
                <p className={styles.empty}>{duels.emptyReceived}</p>
              ) : null}
              {received.map((item) => {
                const isAccepted = item.status === 'accepted';
                return (
                  <article key={item.id} className={`${styles.duel} ${item.status === 'pending' ? styles.duelNew : ''}`}>
                    <p className={`${styles.duelMeta} ${styles.accent}`}>
                      {duels.questionsMeta('IZZIV', item.questionCount)}
                    </p>
                    <h4 className={styles.duelTitle}>{duels.challengesYou(item.challengerUsername)}</h4>
                    <p className={styles.duelNote}>{duels.createdAt(createdAtLabel(item.createdAt))}</p>
                    {isAccepted ? (
                      <div className={styles.duelActions}>
                        <span className={styles.badgeSuccess}>{duels.accepted}</span>
                        <Link href={`/?challenge=${encodeURIComponent(item.id)}`} className={styles.linkAction}>
                          {duels.playNow}
                        </Link>
                      </div>
                    ) : (
                      <div className={styles.duelActions}>
                        <button
                          type="button"
                          className={styles.primaryButton}
                          disabled={busyChallengeId === item.id}
                          onClick={() => void respondToChallenge(item.id, acceptChallenge)}
                        >
                          {duels.accept}
                        </button>
                        <button
                          type="button"
                          className={styles.secondaryButton}
                          disabled={busyChallengeId === item.id}
                          onClick={() => void respondToChallenge(item.id, declineChallenge)}
                        >
                          {duels.decline}
                        </button>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          </div>

          <div>
            <h3 className={styles.columnTitle}>{duels.sent(sent.length)}</h3>
            <div className={styles.stack}>
              {challengesLoading && userId ? (
                <p className={styles.empty}>{text.loading}</p>
              ) : sent.length === 0 ? (
                <p className={styles.empty}>{duels.emptySent}</p>
              ) : null}
              {sent.map((item) => {
                const isAccepted = item.status === 'accepted';
                return (
                  <article key={item.id} className={styles.duel}>
                    <p className={styles.duelMetaRow}>
                      <span className={styles.duelMeta}>{duels.questionsMeta('IZZIV', item.questionCount)}</span>
                      <span className={isAccepted ? styles.badgeSuccess : styles.badgeWarning}>
                        {isAccepted ? duels.accepted : duels.waiting}
                      </span>
                    </p>
                    <h4 className={styles.duelTitle}>{duels.challengeFor(item.opponentUsername)}</h4>
                    {isAccepted && (
                      <Link href={`/?challenge=${encodeURIComponent(item.id)}`} className={styles.linkAction}>
                        {duels.playNow}
                      </Link>
                    )}
                  </article>
                );
              })}
            </div>
          </div>

          <div>
            <h3 className={styles.columnTitle}>{duels.finished(finished.length)}</h3>
            <div className={styles.stack}>
              {challengesLoading && userId ? (
                <p className={styles.empty}>{text.loading}</p>
              ) : finished.length === 0 ? (
                <p className={styles.empty}>{duels.emptyFinished}</p>
              ) : null}
              {finished.map((item) => {
                const isChallenger = item.challengerId === userId;
                const myScore = isChallenger ? item.challengerScore : item.opponentScore;
                const theirScore = isChallenger ? item.opponentScore : item.challengerScore;
                const opponentName = isChallenger ? item.opponentUsername : item.challengerUsername;
                const outcome = item.winnerId === null ? 'draw' : item.winnerId === userId ? 'win' : 'loss';
                const badge = { win: styles.badgeSuccess, loss: styles.badgeError, draw: styles.badgeWarning }[outcome];
                return (
                  <article key={item.id} className={styles.duel}>
                    <p className={styles.duelMetaRow}>
                      <span className={styles.duelMeta}>{duels.questionsMeta('IZZIV', item.questionCount)}</span>
                      <span className={badge}>{duels[outcome]}</span>
                    </p>
                    <h4 className={styles.duelTitle}>{duels.versus(opponentName)}</h4>
                    <p className={`${styles.duelNote} ${styles.mono}`}>
                      {formatPoints(myScore ?? 0)} : {formatPoints(theirScore ?? 0)}
                    </p>
                  </article>
                );
              })}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
