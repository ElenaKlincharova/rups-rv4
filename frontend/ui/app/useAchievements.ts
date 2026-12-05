import { useEffect, useRef, useState } from 'react';
import type { BadgeIcon, ProfileStats } from '@/api/types';
import { getProfileStats, getProfileStatsAfterGame } from '@/service/profileService';
import type { GamePhase } from './useGame';

export type Achievement =
  | { kind: 'level'; level: number; title: string }
  | { kind: 'badge'; id: string; name: string; icon: BadgeIcon };

export type AchievementResult = { achievements: Achievement[]; xpGained: number };

const NONE: AchievementResult = { achievements: [], xpGained: 0 };

export const diffAchievements = (before: ProfileStats, after: ProfileStats): AchievementResult => {
  const achievements: Achievement[] = [];

  if (after.level.level > before.level.level) {
    achievements.push({ kind: 'level', level: after.level.level, title: after.level.title });
  }

  const unlockedBefore = new Set(before.badges.filter((badge) => badge.unlocked).map((badge) => badge.id));
  for (const badge of after.badges) {
    if (badge.unlocked && !unlockedBefore.has(badge.id)) {
      achievements.push({ kind: 'badge', id: badge.id, name: badge.name, icon: badge.icon });
    }
  }

  const xpGained =
    after.level.level > before.level.level
      ? before.level.xpForNextLevel - before.level.xp + after.level.xp
      : after.level.xp - before.level.xp;

  return { achievements, xpGained: Math.max(0, xpGained) };
};

export function useAchievements(userId: string | undefined, gameKey: string | null, phase: GamePhase) {
  const baseline = useRef<{ key: string; stats: Promise<ProfileStats | null> } | null>(null);
  const handledKey = useRef<string | null>(null);
  const [result, setResult] = useState<(AchievementResult & { key: string }) | null>(null);

  useEffect(() => {
    if (!userId || !gameKey) return;

    if (phase === 'started' && baseline.current?.key !== gameKey) {
      baseline.current = { key: gameKey, stats: getProfileStats().catch(() => null) };
      return;
    }

    if (phase === 'completed' && baseline.current?.key === gameKey && handledKey.current !== gameKey) {
      handledKey.current = gameKey;
      const before = baseline.current.stats;
      void before
        .then(async (stats) => (stats ? diffAchievements(stats, await getProfileStatsAfterGame()) : NONE))
        .catch(() => NONE)
        .then((diff) => setResult({ ...diff, key: gameKey }));
    }
  }, [userId, gameKey, phase]);

  return phase === 'completed' && result?.key === gameKey && result.achievements.length > 0 ? result : null;
}
