import { useCallback, useEffect, useRef, useState } from 'react';
import { type DailyRecord, msUntilNextDay, readDailyRecord, todayKey } from './dailyStorage';

export type DailyStatus = {
  ready: boolean;
  dateKey: string;
  record: DailyRecord | null;
  remainingMs: number | null;
  refresh: () => void;
};

export function useDailyStatus(): DailyStatus {
  const [snapshot, setSnapshot] = useState<{ dateKey: string; record: DailyRecord | null } | null>(null);
  const [remainingMs, setRemainingMs] = useState<number | null>(null);
  const dateKeyRef = useRef('');

  const refresh = useCallback(() => {
    const dateKey = todayKey();
    dateKeyRef.current = dateKey;
    setSnapshot({ dateKey, record: readDailyRecord(dateKey) });
  }, []);

  useEffect(() => {
    refresh();
    const tick = () => {
      if (todayKey() !== dateKeyRef.current) refresh();
      setRemainingMs(msUntilNextDay());
    };
    tick();
    const interval = setInterval(tick, 1000);
    return () => clearInterval(interval);
  }, [refresh]);

  return {
    ready: snapshot !== null,
    dateKey: snapshot?.dateKey ?? '',
    record: snapshot?.record ?? null,
    remainingMs,
    refresh,
  };
}
