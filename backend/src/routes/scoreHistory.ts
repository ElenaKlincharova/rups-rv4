import { and, eq, isNotNull, sql } from "drizzle-orm";
import { Router } from "express";
import { requireAuth } from "../auth.js";
import { db } from "../db/index.js";
import { countryGuessGames, countryGuessRounds, gameSessionQuestions, gameSessions } from "../db/schema.js";
import { formatScoreHistory, type ScoreHistoryGroupBy } from "../scoreHistoryUtils.js";

export const scoreHistoryRouter = Router();

// Vrne rezultate uporabnika, združene po dnevih ali tednih
scoreHistoryRouter.get("/score-history", requireAuth, async (req, res, next) => {
  const rawGroupBy = req.query.groupBy ?? "day";

  if (
    typeof rawGroupBy !== "string" ||
    !["day", "week"].includes(rawGroupBy)
  ) {
    res.status(400).json({
      error: "Parameter groupBy mora biti 'day' ali 'week'",
    });
    return;
  }

  const groupBy = rawGroupBy as ScoreHistoryGroupBy;
  const userId = res.locals.userId as string;

  try {
    // Preštejemo vsa vprašanja posamezne map igre
    const questionCounts = db
      .select({
        gameId: gameSessionQuestions.gameId,
        totalQuestions: sql<number>`count(*)::int`.as("total_questions"),
      })
      .from(gameSessionQuestions)
      .groupBy(gameSessionQuestions.gameId)
      .as("question_counts");

    // Datum zaključka pretvorimo v lokalni čas in združimo po dnevu ali tednu
    const mapPeriod =
      groupBy === "week"
        ? sql`date_trunc(
            'week',
            ${gameSessions.finishedAt} AT TIME ZONE 'Europe/Ljubljana'
          )`
        : sql`date_trunc(
            'day',
            ${gameSessions.finishedAt} AT TIME ZONE 'Europe/Ljubljana'
          )`;

    // Pridobimo zaključene map igre trenutnega uporabnika
    const mapRows = await db
      .select({
        period: sql<string>`to_char(${mapPeriod}, 'YYYY-MM-DD')`,
        gamesPlayed: sql<number>`count(*)::int`,
        totalPoints: sql<number>`
          coalesce(sum(${gameSessions.totalPoints}), 0)::int
        `,
        correctAnswers: sql<number>`
          coalesce(sum(${gameSessions.correctAnswers}), 0)::int
        `,
        totalQuestions: sql<number>`
          coalesce(sum(${questionCounts.totalQuestions}), 0)::int
        `,
      })
      .from(gameSessions)
      .leftJoin(
        questionCounts,
        eq(questionCounts.gameId, gameSessions.id),
      )
      .where(
        and(
          eq(gameSessions.userId, userId),
          isNotNull(gameSessions.finishedAt),
        ),
      )
      .groupBy(mapPeriod)
      .orderBy(mapPeriod);

    // Preštejemo vsa vprašanja in pravilne odgovore posamezne igre Guess the Country
    const roundCounts = db
      .select({
        gameId: countryGuessRounds.gameId,
        totalQuestions: sql<number>`count(*)::int`.as("total_questions"),
        correctAnswers: sql<number>`
          count(*) FILTER (
            WHERE ${countryGuessRounds.status} = 'correct'
          )::int
        `.as("correct_answers"),
      })
      .from(countryGuessRounds)
      .groupBy(countryGuessRounds.gameId)
      .as("round_counts");

    const countryGuessPeriod =
      groupBy === "week"
        ? sql`date_trunc(
            'week',
            ${countryGuessGames.finishedAt} AT TIME ZONE 'Europe/Ljubljana'
          )`
        : sql`date_trunc(
            'day',
            ${countryGuessGames.finishedAt} AT TIME ZONE 'Europe/Ljubljana'
          )`;

    // Pridobimo zaključene igre Guess the Country trenutnega uporabnika
    const countryGuessRows = await db
      .select({
        period: sql<string>`to_char(${countryGuessPeriod}, 'YYYY-MM-DD')`,
        gamesPlayed: sql<number>`count(*)::int`,
        correctAnswers: sql<number>`
          coalesce(sum(${roundCounts.correctAnswers}), 0)::int
        `,
        totalQuestions: sql<number>`
          coalesce(sum(${roundCounts.totalQuestions}), 0)::int
        `,
      })
      .from(countryGuessGames)
      .leftJoin(
        roundCounts,
        eq(roundCounts.gameId, countryGuessGames.id),
      )
      .where(
        and(
          eq(countryGuessGames.userId, userId),
          isNotNull(countryGuessGames.finishedAt),
        ),
      )
      .groupBy(countryGuessPeriod)
      .orderBy(countryGuessPeriod);

    res.json(
      formatScoreHistory(
        groupBy,
        mapRows,
        countryGuessRows,
      ),
    );
  } catch (error) {
    next(error);
  }
});
