import { and, eq, isNotNull, sql } from "drizzle-orm";
import { unionAll } from "drizzle-orm/pg-core";
import { Router } from "express";
import { requireAuth } from "../auth.js";
import { db } from "../db/index.js";
import {
  countryGuessGames,
  countryGuessRounds,
  gameAnswers,
  gameModes,
  gameSessionQuestions,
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
