import { and, desc, eq, isNotNull, or, sql } from "drizzle-orm";
import { db } from "./db/index.js";
import {
  challenges,
  countryGuessGames,
  dailyChallengeAttempts,
  gameAnswers,
  gameSessionQuestions,
  gameSessions,
  questions,
  userAchievements,
} from "./db/schema.js";

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

const DAILY_STREAK_TARGET = 7;
const CATEGORY_ANSWER_TARGET = 100;
const CATEGORY_ACCURACY_TARGET = 90;

const getPreviousDate = (date: string): string => {
  const [year, month, day] = date.split("-").map(Number);
  const previous = new Date(Date.UTC(year, month - 1, day - 1));

  return previous.toISOString().slice(0, 10);
};

// Preverimo, ali ima uporabnik sedem zaključenih dnevnih izzivov zapored
const hasDailyChallengeStreak = (
  dates: string[],
  today: string,
): boolean => {
  if (dates.length < DAILY_STREAK_TARGET || dates[0] !== today) {
    return false;
  }

  for (let i = 1; i < DAILY_STREAK_TARGET; i += 1) {
    if (dates[i] !== getPreviousDate(dates[i - 1])) {
      return false;
    }
  }

  return true;
};

export const checkAchievements = async (
  tx: Transaction,
  userId: string | null,
  currentLevel: number,
  today: string,
): Promise<string[]> => {
  // Gostujoče igre ne odklepajo dosežkov
  if (!userId) {
    return [];
  }

  // Preštejemo pravilne odgovore v zaključenih običajnih in mešanih igrah
  const [gameStats] = await tx
    .select({
      correctAnswers: sql<number>`
        COUNT(*) FILTER (
          WHERE ${gameAnswers.correctness} = 'yes'
        )::int
      `,
    })
    .from(gameAnswers)
    .innerJoin(
      gameSessions,
      eq(gameSessions.id, gameAnswers.gameId),
    )
    .where(
      and(
        eq(gameSessions.userId, userId),
        isNotNull(gameSessions.finishedAt),
      ),
    );

  // Pri igri Guess the Country so pravilni odgovori shranjeni ločeno
  const [countryGuessStats] = await tx
    .select({
      correctAnswers: sql<number>`
        COALESCE(SUM(${countryGuessGames.correctCount}), 0)::int
      `,
    })
    .from(countryGuessGames)
    .where(
      and(
        eq(countryGuessGames.userId, userId),
        isNotNull(countryGuessGames.finishedAt),
      ),
    );

  const totalCorrectAnswers =
    Number(gameStats.correctAnswers) +
    Number(countryGuessStats.correctAnswers);

  // Preverimo število odgovorov in uspešnost za vsako kategorijo posebej
  const categoryStats = await tx
    .select({
      category: questions.category,
      totalAnswers: sql<number>`COUNT(*)::int`,
      correctAnswers: sql<number>`
        COUNT(*) FILTER (
          WHERE ${gameAnswers.correctness} = 'yes'
        )::int
      `,
    })
    .from(gameAnswers)
    .innerJoin(
      gameSessions,
      eq(gameSessions.id, gameAnswers.gameId),
    )
    .innerJoin(
      questions,
      eq(questions.id, gameAnswers.questionId),
    )
    .where(
      and(
        eq(gameSessions.userId, userId),
        isNotNull(gameSessions.finishedAt),
      ),
    )
    .groupBy(questions.category);

  const hasCategoryMastery = categoryStats.some((category) => {
    const totalAnswers = Number(category.totalAnswers);
    const correctAnswers = Number(category.correctAnswers);

    if (totalAnswers < CATEGORY_ANSWER_TARGET) {
      return false;
    }

    const accuracy = (correctAnswers / totalAnswers) * 100;
    return accuracy >= CATEGORY_ACCURACY_TARGET;
  });

  // Preverimo, katere celine je uporabnik obiskal v zaključenih igrah.
  const playedContinents = await tx
    .selectDistinct({
      continent: questions.continent,
    })
    .from(gameSessionQuestions)
    .innerJoin(
      gameSessions,
      eq(gameSessionQuestions.gameId, gameSessions.id),
    )
    .innerJoin(
      questions,
      eq(gameSessionQuestions.questionId, questions.id),
    )
    .where(
      and(
        eq(gameSessions.userId, userId),
        isNotNull(gameSessions.finishedAt),
        isNotNull(questions.continent),
      ),
    );

  const hasAllContinents = playedContinents.length === 6;

  // Preverimo število pravilnih odgovorov iz zgodovinskih znamenitosti
  const historyAnswers = categoryStats.find(
    (category) => category.category === "historical_landmarks",
  );

  const historyCorrectAnswers = Number(
    historyAnswers?.correctAnswers ?? 0,
  );

  // Preverimo sedem zadnjih zaključenih dnevnih izzivov
  const dailyAttempts = await tx
    .select({
      challengeDate: dailyChallengeAttempts.challengeDate,
    })
    .from(dailyChallengeAttempts)
    .where(
      and(
        eq(dailyChallengeAttempts.userId, userId),
        isNotNull(dailyChallengeAttempts.finishedAt),
      ),
    )
    .orderBy(desc(dailyChallengeAttempts.challengeDate))
    .limit(DAILY_STREAK_TARGET);

  const dailyStreak = hasDailyChallengeStreak(
    dailyAttempts.map((attempt) => attempt.challengeDate),
    today,
  );

  // Preštejemo zaključene prijateljske izzive, v katerih je uporabnik sodeloval
  const [challengeStats] = await tx
    .select({
      completedChallenges: sql<number>`COUNT(*)::int`,
    })
    .from(challenges)
    .where(
      and(
        eq(challenges.status, "finished"),
        or(
          eq(challenges.challengerId, userId),
          eq(challenges.opponentId, userId),
        ),
      ),
    );

  const completedChallenges = Number(
    challengeStats.completedChallenges,
  );

  const unlockedAchievementIds: string[] = [];

  if (totalCorrectAnswers >= 50) {
    unlockedAchievementIds.push("geography_beginner");
  }

  if (totalCorrectAnswers >= 100) {
    unlockedAchievementIds.push("world_expert");
  }

  if (hasCategoryMastery) {
    unlockedAchievementIds.push("geography_master");
  }

  if (dailyStreak) {
    unlockedAchievementIds.push("loyal_explorer");
  }

  if (completedChallenges >= 10) {
    unlockedAchievementIds.push("competitor");
  }

  if (hasAllContinents) {
    unlockedAchievementIds.push("continent_explorer");
  }

  if (historyCorrectAnswers >= 25) {
    unlockedAchievementIds.push("history_expert");
  }

  if (currentLevel >= 10) {
    unlockedAchievementIds.push("meridiani_master");
  }

  if (unlockedAchievementIds.length === 0) {
    return [];
  }

  // Shranimo samo nove dosežke, že odklenjenih ne dodajamo ponovno
  const newlyUnlocked = await tx
    .insert(userAchievements)
    .values(
      unlockedAchievementIds.map((achievementId) => ({
        userId,
        achievementId,
      })),
    )
    .onConflictDoNothing()
    .returning({
      achievementId: userAchievements.achievementId,
    });

  return newlyUnlocked.map((achievement) => achievement.achievementId);
};
