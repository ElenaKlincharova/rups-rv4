import { and, eq, isNotNull } from "drizzle-orm";
import { Router } from "express";
import { optionalAuth } from "../auth.js";
import { db } from "../db/index.js";
import { dailyChallengeAttempts, users } from "../db/schema.js";
import { getDailyDateKey } from "../dailyChallenge.js";
import { rankDailyAttempts } from "../dailyRanking.js";

const DAILY_QUESTION_COUNT = 10;
const RANKING_LIMIT = 10;

export const dailyRouter = Router();
dailyRouter.use(optionalAuth);

dailyRouter.get("/ranking", async (_req, res) => {
  const challengeDate = getDailyDateKey();
  const userId = (res.locals.userId as string | undefined) ?? null;

  const attempts = await db
    .select({
      userId: dailyChallengeAttempts.userId,
      username: users.username,
      score: dailyChallengeAttempts.score,
      correctAnswers: dailyChallengeAttempts.correctAnswers,
      finishedAt: dailyChallengeAttempts.finishedAt,
    })
    .from(dailyChallengeAttempts)
    .innerJoin(users, eq(dailyChallengeAttempts.userId, users.id))
    .where(
      and(
        eq(dailyChallengeAttempts.challengeDate, challengeDate),
        isNotNull(dailyChallengeAttempts.finishedAt),
        isNotNull(dailyChallengeAttempts.score),
      ),
    );

  const ranked = rankDailyAttempts(
    attempts.map((attempt) => ({
      userId: attempt.userId,
      username: attempt.username,
      score: attempt.score ?? 0,
      correctAnswers: attempt.correctAnswers ?? 0,
      finishedAt: attempt.finishedAt ?? new Date(0),
    })),
  );
  const me = userId ? ranked.find((attempt) => attempt.userId === userId) : undefined;

  res.json({
    date: challengeDate,
    questionCount: DAILY_QUESTION_COUNT,
    participants: ranked.length,
    entries: ranked.slice(0, RANKING_LIMIT).map((attempt) => ({
      rank: attempt.rank,
      username: attempt.username,
      score: attempt.score,
      correctAnswers: attempt.correctAnswers,
      isMe: attempt.userId === userId,
    })),
    me: me ? { rank: me.rank, score: me.score, correctAnswers: me.correctAnswers } : null,
  });
});