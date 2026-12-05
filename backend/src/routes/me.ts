import { and, eq, isNotNull, sql } from "drizzle-orm";
import { Router } from "express";
import { requireAuth } from "../auth.js";
import { db } from "../db/index.js";
import {
  countryGuessGames,
  countryGuessRounds,
  gameAnswers,
  gameSessions,
} from "../db/schema.js";

export const meRouter = Router();

// Vrne skupno statistiko trenutno prijavljenega uporabnika
meRouter.get("/stats", requireAuth, async (_req, res) => {
  const userId = res.locals.userId as string;

  const [
    mapGames,
    countryGames,
    mapAnswers,
    countryAnswers,
  ] = await Promise.all([
    // Število začetih običajnih iger
    db
      .select({
        count: sql<number>`COUNT(*)::int`,
      })
      .from(gameSessions)
      .where(eq(gameSessions.userId, userId)),

    // Število začetih iger Guess the Country
    db
      .select({
        count: sql<number>`COUNT(*)::int`,
      })
      .from(countryGuessGames)
      .where(eq(countryGuessGames.userId, userId)),

    // Odgovori in pravilni odgovori pri običajnih igrah
    db
      .select({
        answered: sql<number>`COUNT(*)::int`,
        correct: sql<number>`
          COUNT(*) FILTER (
            WHERE ${gameAnswers.correctness} = 'yes'
          )::int
        `,
      })
      .from(gameAnswers)
      .innerJoin(
        gameSessions,
        eq(gameAnswers.gameId, gameSessions.id),
      )
      .where(eq(gameSessions.userId, userId)),

    // Odgovori in pravilni odgovori pri Guess the Country
    db
      .select({
        answered: sql<number>`
          COUNT(*) FILTER (
            WHERE ${countryGuessRounds.lastAnswer} IS NOT NULL
          )::int
        `,
        correct: sql<number>`
          COUNT(*) FILTER (
            WHERE ${countryGuessRounds.status} = 'correct'
          )::int
        `,
      })
      .from(countryGuessRounds)
      .innerJoin(
        countryGuessGames,
        eq(countryGuessRounds.gameId, countryGuessGames.id),
      )
      .where(eq(countryGuessGames.userId, userId)),
  ]);

  const gamesPlayed =
    Number(mapGames[0].count) +
    Number(countryGames[0].count);

  const questionsAnswered =
    Number(mapAnswers[0].answered) +
    Number(countryAnswers[0].answered);

  const correctAnswers =
    Number(mapAnswers[0].correct) +
    Number(countryAnswers[0].correct);

  const accuracy =
    questionsAnswered === 0
      ? 0
      : Number(
          ((correctAnswers / questionsAnswered) * 100).toFixed(1),
        );

  res.json({
    totals: {
      gamesPlayed,
      questionsAnswered,
      accuracy,
    },
  });
});
