'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { getDailyClassOverview, getDailyRanking } from '@/service/dailyService';
import type {
  DailyClassOverview,
  FinishedChallenge,
  ReceivedChallenge,
  SentChallenge,
} from '@/api/mockDaily';
import { challengeNumber } from './dailyStorage';
import { formatAgo, formatCountdown, formatPoints, gameText } from './gameText';
import { useDailyStatus } from './useDailyStatus';
import { GAME_MODES } from './useGame';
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
  const daily = useDailyStatus();
  const auth = useAuth();
  const [overview, setOverview] = useState<DailyClassOverview | null>(null);
  const [received, setReceived] = useState<ReceivedChallenge[]>([]);
  const [sent, setSent] = useState<SentChallenge[]>([]);
  const [finished, setFinished] = useState<FinishedChallenge[]>([]);
  const [acceptedIds, setAcceptedIds] = useState<string[]>([]);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [opponent, setOpponent] = useState('');
  const [category, setCategory] = useState<string>(GAME_MODES[0].name);
  const [ranking, setRanking] = useState<DailyRanking | null>(null);
  const [rankingError, setRankingError] = useState<string | null>(null);

  useEffect(() => {
    let isCurrent = true;
    void getDailyClassOverview().then((data) => {
      if (!isCurrent) return;
      setOverview(data);
      setReceived(data.received);
      setSent(data.sent);
      setFinished(data.finished);
      setOpponent(data.results[0]?.name ?? '');
    });
    return () => {
      isCurrent = false;
    };
  }, []);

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

  const sendChallenge = () => {
    if (!opponent) return;
    setSent((current) => [
      { id: `s${Date.now()}`, to: opponent, category, myPoints: null },
      ...current,
    ]);
    setIsFormOpen(false);
  };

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
              <span className={record ? styles.badgeSuccess : styles.badgeInfo}>
                {record ? text.playedBadge : text.availableBadge}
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
              {record ? formatPoints(record.points) : text.unplayedSummary(QUESTIONS_PER_DAY)}
            </span>
            {record && ranking?.me && (
              <span className={styles.rank}>{text.rankOf(ranking.me.rank, ranking.participants)}</span>
            )}
          </div>
          {!record && daily.ready && (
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
            onClick={() => setIsFormOpen((open) => !open)}
          >
            <SwordsIcon />
            {duels.sendAction}
          </button>
        </div>

        {isFormOpen && overview && (
          <form
            className={styles.form}
            onSubmit={(event) => {
              event.preventDefault();
              sendChallenge();
            }}
          >
            <label className={styles.field}>
              <span>{duels.opponentLabel}</span>
              <select value={opponent} onChange={(event) => setOpponent(event.target.value)}>
                {overview.results.map(({ name }) => (
                  <option key={name} value={name}>{name}</option>
                ))}
              </select>
            </label>
            <label className={styles.field}>
              <span>{duels.categoryLabel}</span>
              <select value={category} onChange={(event) => setCategory(event.target.value)}>
                {GAME_MODES.map(({ id, name }) => (
                  <option key={id} value={name}>{name}</option>
                ))}
              </select>
            </label>
            <div className={styles.formActions}>
              <button type="submit" className={styles.primaryButton}>{duels.send}</button>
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
              {received.length === 0 && <p className={styles.empty}>{duels.emptyReceived}</p>}
              {received.map((item) => {
                const isAccepted = acceptedIds.includes(item.id);
                return (
                  <article key={item.id} className={`${styles.duel} ${!isAccepted ? styles.duelNew : ''}`}>
                    <p className={`${styles.duelMeta} ${styles.accent}`}>
                      {duels.questionsMeta(item.category.toUpperCase(), item.questionCount)}
                    </p>
                    <h4 className={styles.duelTitle}>{duels.challengesYou(item.from)}</h4>
                    <p className={styles.duelNote}>{duels.receivedAgo(formatAgo(item.minutesAgo))}</p>
                    {isAccepted ? (
                      <div className={styles.duelActions}>
                        <span className={styles.badgeSuccess}>{duels.accepted}</span>
                        <Link href="/" className={styles.linkAction}>{duels.playNow}</Link>
                      </div>
                    ) : (
                      <div className={styles.duelActions}>
                        <button
                          type="button"
                          className={styles.primaryButton}
                          onClick={() => setAcceptedIds((ids) => [...ids, item.id])}
                        >
                          {duels.accept}
                        </button>
                        <button
                          type="button"
                          className={styles.secondaryButton}
                          onClick={() => setReceived((list) => list.filter(({ id }) => id !== item.id))}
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
              {sent.length === 0 && <p className={styles.empty}>{duels.emptySent}</p>}
              {sent.map((item) => (
                <article key={item.id} className={styles.duel}>
                  <p className={styles.duelMetaRow}>
                    <span className={styles.duelMeta}>{item.category.toUpperCase()}</span>
                    <span className={styles.badgeWarning}>{duels.waiting}</span>
                  </p>
                  <h4 className={styles.duelTitle}>{duels.challengeFor(item.to)}</h4>
                  <p className={styles.duelNote}>
                    {item.myPoints !== null && (
                      <>
                        {duels.yourResult} <span className={`${styles.mono} ${styles.accent}`}>{formatPoints(item.myPoints)}</span>
                        {' · '}
                      </>
                    )}
                    {duels.sentToday}
                  </p>
                </article>
              ))}
            </div>
          </div>

          <div>
            <h3 className={styles.columnTitle}>{duels.finished(finished.length)}</h3>
            <div className={styles.stack}>
              {finished.length === 0 && <p className={styles.empty}>{duels.emptyFinished}</p>}
              {finished.map((item) => {
                const outcome = item.myPoints > item.theirPoints ? 'win' : item.myPoints < item.theirPoints ? 'loss' : 'draw';
                const badge = { win: styles.badgeSuccess, loss: styles.badgeError, draw: styles.badgeWarning }[outcome];
                return (
                  <article key={item.id} className={styles.duel}>
                    <p className={styles.duelMetaRow}>
                      <span className={styles.duelMeta}>{item.category.toUpperCase()}</span>
                      <span className={badge}>{duels[outcome]}</span>
                    </p>
                    <h4 className={styles.duelTitle}>{duels.versus(item.opponent)}</h4>
                    <p className={`${styles.duelNote} ${styles.mono}`}>
                      {formatPoints(item.myPoints)} : {formatPoints(item.theirPoints)}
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
