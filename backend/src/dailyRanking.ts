export type DailyAttempt = {
  userId: string;
  username: string;
  score: number;
  correctAnswers: number;
  finishedAt: Date;
};

export type RankedAttempt = DailyAttempt & { rank: number };

export const rankDailyAttempts = (attempts: DailyAttempt[]): RankedAttempt[] => {
  const sorted = [...attempts].sort(
    (a, b) =>
      b.score - a.score ||
      b.correctAnswers - a.correctAnswers ||
      a.finishedAt.getTime() - b.finishedAt.getTime(),
  );

  return sorted.map((attempt, index) => {
    const firstEqual = sorted.findIndex(
      (other) => other.score === attempt.score && other.correctAnswers === attempt.correctAnswers,
    );
    return { ...attempt, rank: (firstEqual === -1 ? index : firstEqual) + 1 };
  });
};