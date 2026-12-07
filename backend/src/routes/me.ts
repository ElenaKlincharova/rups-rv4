import { and, eq, isNotNull, sql } from "drizzle-orm";
import { unionAll } from "drizzle-orm/pg-core";
import { Router } from "express";
import { requireAuth } from "../auth.js";
import { db } from "../db/index.js";
import {
  countryGuessGames,
  countryGuessRounds,
  dailyChallengeAttempts,
  achievements,
  gameAnswers,
  gameModes,
  gameSessionQuestions,
  gameSessions,
  questions,
  userAchievements,
  users,
} from "../db/schema.js";
import { calculateDailyChallengeStreak, getDailyDateKey } from "../dailyChallenge.js";
import { GOOD_ACCURACY, MIN_QUESTIONS, pickWeakAreas } from "../areasToImprove.js";

export const meRouter = Router();

const MAX_POINTS_PER_QUESTION = 1000;

// Imena kategorij za prikaz statistike na profilu
const CATEGORY_NAMES: Record<string, string> = {
  capitals: "Glavna mesta",
  countries: "Države",
  cities: "Mesta",
  landforms: "Reliefne oblike",
  seas: "Morja",
  islands: "Otoki",
  lakes: "Jezera",
  rivers: "Reke",
  basins: "Povodja",
  guess_country: "Ugibanje držav",
  historical_landmarks: "Zgodovinske znamenitosti",
  image_recognition: "Prepoznavanje slik",
  geopolitics: "Geopolitika",
  mountains: "Gorstva",
};

// Imena celin za prikaz statistike na profilu
const CONTINENT_NAMES: Record<string, string> = {
  europe: "Evropa",
  asia: "Azija",
  africa: "Afrika",
  "north-america": "Severna Amerika",
  "south-america": "Južna Amerika",
  oceania: "Oceanija",
};

// Izračuna uspešnost glede na dosežene in možne točke
const calculateAccuracy = (earnedPoints: number, possiblePoints: number) =>
  possiblePoints === 0
    ? 0
    : Number(
        ((earnedPoints / possiblePoints) * 100).toFixed(1),
      );

// Vrne skupno statistiko trenutno prijavljenega uporabnika
meRouter.get("/stats", requireAuth, async (_req, res) => {
  const userId = res.locals.userId as string;

  const [
    mapGames,
    countryGames,
    mapTotals,
    countryTotals,
    categoryStats,
    continentStats,
    dailyAttempts,
    [profileUser],
    badgeRows,
  ] = await Promise.all([
    // Število zaključenih običajnih iger
    db
      .select({
        count: sql<number>`COUNT(*)::int`,
      })
      .from(gameSessions)
      .where(
        and(
          eq(gameSessions.userId, userId),
          isNotNull(gameSessions.finishedAt),
        ),
      ),

    // Število zaključenih iger Guess the Country
    db
      .select({
        count: sql<number>`COUNT(*)::int`,
      })
      .from(countryGuessGames)
      .where(
        and(
          eq(countryGuessGames.userId, userId),
          isNotNull(countryGuessGames.finishedAt),
        ),
      ),

    // Skupne točke in število vprašanj v zaključenih običajnih igrah
    db
      .select({
        totalPoints: sql<number>`
          COALESCE(SUM(${gameAnswers.points}), 0)::int
        `,
        totalQuestions: sql<number>`COUNT(${gameSessionQuestions.questionId})::int`,
        answered: sql<number>`
          COUNT(${gameAnswers.questionId})::int
        `,
      })
      .from(gameSessions)
      .leftJoin(
        gameSessionQuestions,
        eq(gameSessionQuestions.gameId, gameSessions.id),
      )
      .leftJoin(
        gameAnswers,
        and(
          eq(gameAnswers.gameId, gameSessionQuestions.gameId),
          eq(gameAnswers.questionId, gameSessionQuestions.questionId),
        ),
      )
      .where(
        and(
          eq(gameSessions.userId, userId),
          isNotNull(gameSessions.finishedAt),
        ),
      ),

    // Rezultati zaključenih iger Guess the Country
    db
      .select({
        totalRounds: sql<number>`COUNT(*)::int`,
        correct: sql<number>`
          COUNT(*) FILTER (
            WHERE ${countryGuessRounds.status} = 'correct'
          )::int
        `,
        answered: sql<number>`
          COUNT(*) FILTER (
            WHERE ${countryGuessRounds.lastAnswer} IS NOT NULL
               OR ${countryGuessRounds.status} = 'correct'
          )::int
        `,
      })
      .from(countryGuessGames)
      .innerJoin(
        countryGuessRounds,
        eq(countryGuessRounds.gameId, countryGuessGames.id),
      )
      .where(
        and(
          eq(countryGuessGames.userId, userId),
          isNotNull(countryGuessGames.finishedAt),
        ),
      ),

    // Uspešnost po kategorijah običajnih iger
    // Upoštevamo vsa vprašanja zaključene igre, tudi neodgovorjena
    db
      .select({
        id: questions.category,
        totalQuestions: sql<number>`COUNT(*)::int`,
        totalPoints: sql<number>`
          COALESCE(SUM(${gameAnswers.points}), 0)::int
        `,
        answered: sql<number>`
          COUNT(${gameAnswers.questionId})::int
        `,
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
      .leftJoin(
        gameAnswers,
        and(
          eq(gameAnswers.gameId, gameSessionQuestions.gameId),
          eq(gameAnswers.questionId, gameSessionQuestions.questionId),
        ),
      )
      .where(
        and(
          eq(gameSessions.userId, userId),
          isNotNull(gameSessions.finishedAt),
        ),
      )
      .groupBy(questions.category),

    // Uspešnost po celinah običajnih iger
    db
      .select({
        id: questions.continent,
        totalQuestions: sql<number>`COUNT(*)::int`,
        totalPoints: sql<number>`
          COALESCE(SUM(${gameAnswers.points}), 0)::int
        `,
        answered: sql<number>`
          COUNT(${gameAnswers.questionId})::int
        `,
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
      .leftJoin(
        gameAnswers,
        and(
          eq(gameAnswers.gameId, gameSessionQuestions.gameId),
          eq(gameAnswers.questionId, gameSessionQuestions.questionId),
        ),
      )
      .where(
        and(
          eq(gameSessions.userId, userId),
          isNotNull(gameSessions.finishedAt),
        ),
      )
      .groupBy(questions.continent),

    // Datumi vseh zaključenih dnevnih izzivov
    db
      .select({
        challengeDate: dailyChallengeAttempts.challengeDate,
      })
      .from(dailyChallengeAttempts)
      .where(
        and(
          eq(dailyChallengeAttempts.userId, userId),
          isNotNull(dailyChallengeAttempts.finishedAt),
        ),
      ),

    db
      .select({
        level: users.level,
        xp: users.xp,
      })
      .from(users)
      .where(eq(users.id, userId))
      .limit(1),

    db
      .select({
        id: achievements.id,
        name: achievements.name,
        description: achievements.description,
        icon: achievements.icon,
        unlockedAt: userAchievements.unlockedAt,
      })
      .from(achievements)
      .leftJoin(
        userAchievements,
        and(
          eq(userAchievements.achievementId, achievements.id),
          eq(userAchievements.userId, userId),
        ),
      )
      .orderBy(achievements.sortOrder),
  ]);

  if (!profileUser) {
    res.status(401).json({ error: "Prijava je potrebna" });
    return;
  }

  const completedMapGames = Number(mapGames[0].count);
  const completedCountryGames = Number(countryGames[0].count);

  const mapQuestionCount = Number(mapTotals[0].totalQuestions);
  const mapAnsweredCount = Number(mapTotals[0].answered);
  const mapPoints = Number(mapTotals[0].totalPoints);

  const countryRoundCount = Number(countryTotals[0].totalRounds);
  const countryAnsweredCount = Number(countryTotals[0].answered);
  const countryCorrectCount = Number(countryTotals[0].correct);

  // Pri Guess the Country je pravilen odgovor vreden 1000 točk,
  // napačen, preskočen ali neodgovorjen odgovor pa 0 točk
  const countryPoints = countryCorrectCount * MAX_POINTS_PER_QUESTION;

  const totalPoints = mapPoints + countryPoints;

  const possiblePoints =
    (mapQuestionCount + countryRoundCount) *
    MAX_POINTS_PER_QUESTION;

  const questionsAnswered =
    mapAnsweredCount + countryAnsweredCount;

  const gamesPlayed =
    completedMapGames + completedCountryGames;

  // Uspešnost po kategorijah običajnih iger
  const categories = categoryStats.map((item) => ({
    id: item.id,
    name: CATEGORY_NAMES[item.id] ?? item.id,
    accuracy: calculateAccuracy(
      Number(item.totalPoints),
      Number(item.totalQuestions) * MAX_POINTS_PER_QUESTION,
    ),
  }));

  // Guess the Country nima običajnih točk, zato pravilen krog
  // pretvorimo v 1000 točk za izračun primerljive uspešnosti
  if (countryRoundCount > 0) {
    categories.push({
      id: "guess_country",
      name: CATEGORY_NAMES.guess_country,
      accuracy: calculateAccuracy(
        countryPoints,
        countryRoundCount * MAX_POINTS_PER_QUESTION,
      ),
    });
  }

  categories.sort((a, b) => a.name.localeCompare(b.name, "sl"));

  // Uspešnost po celinah
  const continents = continentStats
    .map((item) => ({
      id: item.id,
      name: CONTINENT_NAMES[item.id] ?? item.id,
      accuracy: calculateAccuracy(
        Number(item.totalPoints),
        Number(item.totalQuestions) * MAX_POINTS_PER_QUESTION,
      ),
    }))
    .sort((a, b) => a.name.localeCompare(b.name, "sl"));


  const dailyStreak = calculateDailyChallengeStreak(
    dailyAttempts.map((attempt) => attempt.challengeDate),
    getDailyDateKey(),
  );

  res.json({
    level: {
      level: profileUser.level,
      xp: profileUser.xp,
    },
    totals: {
      gamesPlayed,
      questionsAnswered,
      accuracy: calculateAccuracy(totalPoints, possiblePoints),
      totalPoints,
    },
    categories,
    continents,
    badges: badgeRows.map((badge) => ({
      id: badge.id,
      name: badge.name,
      description: badge.description,
      icon: badge.icon,
      unlocked: badge.unlockedAt !== null,
    })),
    dailyChallengeStreak: dailyStreak.currentStreak,
    longestDailyChallengeStreak: dailyStreak.longestStreak,
  });
});

meRouter.get("/areas-to-improve", requireAuth, async (_req, res) => {
  const userId = res.locals.userId as string;

  const finishedQuestions = (column: typeof questions.category | typeof questions.continent) =>
    db
      .select({
        id: sql<string>`${column}`,
        questions: sql<number>`COUNT(*)::int`,
        earnedPoints: sql<number>`COALESCE(SUM(${gameAnswers.points}), 0)::int`,
      })
      .from(gameSessionQuestions)
      .innerJoin(gameSessions, eq(gameSessionQuestions.gameId, gameSessions.id))
      .innerJoin(questions, eq(gameSessionQuestions.questionId, questions.id))
      .leftJoin(
        gameAnswers,
        and(
          eq(gameAnswers.gameId, gameSessionQuestions.gameId),
          eq(gameAnswers.questionId, gameSessionQuestions.questionId),
        ),
      )
      .where(and(eq(gameSessions.userId, userId), isNotNull(gameSessions.finishedAt)))
      .groupBy(column);

  const [categoryStats, continentStats, [countryGuess], modes] = await Promise.all([
    finishedQuestions(questions.category),
    finishedQuestions(questions.continent),
    db
      .select({
        questions: sql<number>`COUNT(*)::int`,
        correct: sql<number>`COUNT(*) FILTER (WHERE ${countryGuessRounds.status} = 'correct')::int`,
      })
      .from(countryGuessGames)
      .innerJoin(countryGuessRounds, eq(countryGuessRounds.gameId, countryGuessGames.id))
      .where(and(eq(countryGuessGames.userId, userId), isNotNull(countryGuessGames.finishedAt))),
    db
      .select({ id: gameModes.id, kind: gameModes.kind, category: gameModes.category })
      .from(gameModes)
      .where(eq(gameModes.active, true)),
  ]);

  if (countryGuess.questions > 0) {
    categoryStats.push({
      id: "guess_country",
      questions: countryGuess.questions,
      earnedPoints: countryGuess.correct * MAX_POINTS_PER_QUESTION,
    });
  }

  const gameModeFor = (category: string) =>
    modes.find((mode) =>
      category === "guess_country" ? mode.kind === "country_guess" : mode.category === category,
    )?.id ?? null;

  res.json({
    categories: pickWeakAreas(categoryStats, 3).map((area) => ({
      ...area,
      name: CATEGORY_NAMES[area.id] ?? area.id,
      gameModeId: gameModeFor(area.id),
    })),
    continents: pickWeakAreas(continentStats, 2).map((area) => ({
      ...area,
      name: CONTINENT_NAMES[area.id] ?? area.id,
    })),
    minQuestions: MIN_QUESTIONS,
    goodAccuracy: GOOD_ACCURACY,
  });
});

const HISTORY_DEFAULT_LIMIT = 10;
const HISTORY_MAX_LIMIT = 50;

// Celo število v dovoljenem razponu ali privzeta vrednost, če parameter manjka
const parsePageParam = (value: unknown, fallback: number, max: number) => {
  if (value === undefined) return fallback;
  if (typeof value !== "string" || !/^\d{1,6}$/.test(value)) return null;
  const number = Number(value);
  return number <= max ? number : null;
};

// GET /api/me/games?limit=10&offset=0
meRouter.get("/games", requireAuth, async (req, res) => {
  const userId = res.locals.userId as string;
  const limit = parsePageParam(req.query.limit, HISTORY_DEFAULT_LIMIT, HISTORY_MAX_LIMIT);
  const offset = parsePageParam(req.query.offset, 0, Number.MAX_SAFE_INTEGER);

  if (limit === null || limit === 0 || offset === null) {
    res.status(400).json({
      error: `Parametra limit (1–${HISTORY_MAX_LIMIT}) in offset morata biti nenegativni celi števili`,
    });
    return;
  }

  const mapGames = db
    .select({
      id: sql<string>`${gameSessions.id}::text`.as("id"),
      gameModeId: sql<number | null>`${gameModes.id}`.as("game_mode_id"),
      playedAt: sql<Date>`${gameSessions.finishedAt}`.as("played_at"),
      correct: sql<number>`${gameSessions.correctAnswers}`.as("correct"),
      total: sql<number>`(
        SELECT COUNT(*)::int FROM ${gameSessionQuestions}
        WHERE ${gameSessionQuestions.gameId} = ${gameSessions.id}
      )`.as("total"),
      points: sql<number>`${gameSessions.totalPoints}`.as("points"),
    })
    .from(gameSessions)
    .leftJoin(gameModes, eq(gameModes.slug, gameSessions.gameMode))
    .where(and(eq(gameSessions.userId, userId), isNotNull(gameSessions.finishedAt)));

  const countryCorrect = sql<number>`COALESCE(${countryGuessGames.correctCount}, (
    SELECT COUNT(*)::int FROM ${countryGuessRounds}
    WHERE ${countryGuessRounds.gameId} = ${countryGuessGames.id} AND ${countryGuessRounds.status} = 'correct'
  ))`;

  const countryGames = db
    .select({
      id: sql<string>`${countryGuessGames.id}::text`.as("id"),
      gameModeId: sql<number | null>`${gameModes.id}`.as("game_mode_id"),
      playedAt: sql<Date>`${countryGuessGames.finishedAt}`.as("played_at"),
      correct: sql<number>`${countryCorrect}`.as("correct"),
      total: sql<number>`(
        SELECT COUNT(*)::int FROM ${countryGuessRounds}
        WHERE ${countryGuessRounds.gameId} = ${countryGuessGames.id}
      )`.as("total"),
      points: sql<number>`${countryCorrect}`.as("points"),
    })
    .from(countryGuessGames)
    .leftJoin(gameModes, eq(gameModes.kind, "country_guess"))
    .where(and(eq(countryGuessGames.userId, userId), isNotNull(countryGuessGames.finishedAt)));

  const [games, [mapCount], [countryCount]] = await Promise.all([
    unionAll(mapGames, countryGames)
      .orderBy(sql`played_at DESC`, sql`id`)
      .limit(limit)
      .offset(offset),
    db
      .select({ count: sql<number>`COUNT(*)::int` })
      .from(gameSessions)
      .where(and(eq(gameSessions.userId, userId), isNotNull(gameSessions.finishedAt))),
    db
      .select({ count: sql<number>`COUNT(*)::int` })
      .from(countryGuessGames)
      .where(and(eq(countryGuessGames.userId, userId), isNotNull(countryGuessGames.finishedAt))),
  ]);

  res.json({
    games: games.map((game) => ({
      ...game,
      playedAt: new Date(game.playedAt).toISOString(),
    })),
    total: mapCount.count + countryCount.count,
    limit,
    offset,
  });
});
