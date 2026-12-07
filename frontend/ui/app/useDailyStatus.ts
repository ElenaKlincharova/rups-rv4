import { useCallback, useEffect, useRef, useState } from 'react';
import type { DailyRecord } from './dailyStorage';
import { msUntilNextDay, todayKey } from './dailyStorage';
import { getDailyChallengeStatus } from '@/service/dailyService';
import { gameText } from './gameText';

export type DailyStatus = {
  ready: boolean;
  dateKey: string;
  record: DailyRecord | null;
  alreadyPlayed: boolean;
  isLoading: boolean;
  error: string | null;
  remainingMs: number | null;
  refresh: () => void;
};

export function useDailyStatus(userId?: string): DailyStatus {
  const [snapshot, setSnapshot] = useState<{
    dateKey: string;
    record: DailyRecord | null;
    alreadyPlayed: boolean;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [remainingMs, setRemainingMs] = useState<number | null>(null);
  const dateKeyRef = useRef('');
  const requestId = useRef(0);

  const refresh = useCallback(() => {
    const id = ++requestId.current;
    void getDailyChallengeStatus()
      .then((status) => {
        if (id !== requestId.current) return;
        const attempt = status.attempt;
        const record =
          attempt?.finishedAt !== null &&
          attempt?.finishedAt !== undefined &&
          attempt.score !== null &&
          attempt.correctAnswers !== null
            ? {
                points: attempt.score,
                correct: attempt.correctAnswers,
                total: status.questionCount,
              }
            : null;
        dateKeyRef.current = status.date;
        setSnapshot({
          dateKey: status.date,
          record,
          alreadyPlayed: status.alreadyPlayed,
        });
        setError(null);
      })
      .catch((caught: unknown) => {
        if (id === requestId.current) {
          setError(caught instanceof Error ? caught.message : gameText.errors.unknown);
        }
      });
  }, []);

  useEffect(() => {
    refresh();
    const tick = () => {
      if (dateKeyRef.current && todayKey() !== dateKeyRef.current) refresh();
      setRemainingMs(msUntilNextDay());
    };
    tick();
    const interval = setInterval(tick, 1000);
    return () => {
      clearInterval(interval);
      requestId.current += 1;
    };
  }, [refresh, userId]);

  return {
    ready: snapshot !== null,
    dateKey: snapshot?.dateKey ?? '',
    record: snapshot?.record ?? null,
    alreadyPlayed: snapshot?.alreadyPlayed ?? false,
    isLoading: snapshot === null && error === null,
    error,
    remainingMs,
    refresh,
  };
}
