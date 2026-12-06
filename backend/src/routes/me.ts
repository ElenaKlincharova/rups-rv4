import { and, eq, isNotNull, sql } from "drizzle-orm";
import { Router } from "express";
import { requireAuth } from "../auth.js";
import { db } from "../db/index.js";
import {
  countryGuessGames,
  countryGuessRounds,
  gameAnswers,
  gameSessionQuestions,
  gameSessions,
  questions,
} from "../db/schema.js";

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
          COALESCE(SUM(${gameSessions.totalPoints}), 0)::int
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
  ]);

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

  res.json({
    totals: {
      gamesPlayed,
      questionsAnswered,
      accuracy: calculateAccuracy(totalPoints, possiblePoints),
      totalPoints,
    },
    categories,
    continents,
  });
});
