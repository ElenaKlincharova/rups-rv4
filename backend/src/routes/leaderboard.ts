import { and, asc, desc, eq, isNotNull, sql, gte } from "drizzle-orm";
import { Router } from "express";
import { optionalAuth } from "../auth.js";
import { db } from "../db/index.js";
import { countryGuessGames, countryGuessRounds, gameSessions, users } from "../db/schema.js";
import { findGameModeById } from "../gameModes.js";

export const leaderboardRouter = Router();
leaderboardRouter.use(optionalAuth);

type LeaderboardRow = {
  userId: string;
  name: string;
  score: number;
};

type LeaderboardPeriod = "all" | "weekly";

// Začetek trenutnega tedna: ponedeljek ob 00:00 po lokalnem času Europe/Ljubljana
const getWeeklyStart = () => sql<Date>`
  (
    date_trunc(
      'week',
      now() AT TIME ZONE 'Europe/Ljubljana'
    ) AT TIME ZONE 'Europe/Ljubljana'
  )
`;

// Iz vseh uporabnikovih rezultatov vrnemo najboljših 10
// in dodatno trenutnega uporabnika, če ni med prvimi 10
export const formatLeaderboard = (
  rows: LeaderboardRow[],
  currentUserId?: string,
) => {
  const ranked = rows.map((row, index) => ({
    ...row,
    score: Number(row.score),
    rank: index + 1,
  }));

  const result = ranked.slice(0, 10);

  const currentUser = currentUserId
    ? ranked.find((entry) => entry.userId === currentUserId)
    : undefined;

  if (
    currentUser &&
    !result.some((entry) => entry.userId === currentUser.userId)
  ) {
    result.push(currentUser);
  }

  return result.map(({ name, score, rank }) => ({
    name,
    score,
    rank,
  }));
};

// Map and mixed-game scores are both stored in game_sessions.
const getGameSessionLeaderboard = async (
  gameMode: string,
  period: LeaderboardPeriod,
  currentUserId?: string,
) => {
  const rows = await db
    .select({
      userId: gameSessions.userId,
      name: users.username,
      score: sql<number>`
        MAX(${gameSessions.totalPoints})::int
      `,
    })
    .from(gameSessions)
    .innerJoin(users, eq(gameSessions.userId, users.id))
    .where(
      and(
        eq(gameSessions.gameMode, gameMode),
        isNotNull(gameSessions.finishedAt),
        period === "weekly"
          ? gte(gameSessions.finishedAt, getWeeklyStart())
          : undefined,
      ),
    )
    .groupBy(gameSessions.userId, users.username)
    .orderBy(
      desc(sql`MAX(${gameSessions.totalPoints})`),
      asc(users.username),
    );

  return formatLeaderboard(
    rows as LeaderboardRow[],
    currentUserId,
  );
};

// Lestvica za Guess the Country
// Rezultat je število pravilno uganjenih držav
const getCountryGuessLeaderboard = async (
  period: LeaderboardPeriod,
  currentUserId?: string,
) => {
  const roundScores = db
    .select({
      gameId: countryGuessRounds.gameId,
      score: sql<number>`
        COUNT(*) FILTER (
          WHERE ${countryGuessRounds.status} = 'correct'
        )::int
      `.as("score"),
    })
    .from(countryGuessRounds)
    .groupBy(countryGuessRounds.gameId)
    .as("round_scores");

  const rows = await db
    .select({
      userId: countryGuessGames.userId,
      name: users.username,
      score: sql<number>`
        MAX(${roundScores.score})::int
      `,
    })
    .from(countryGuessGames)
    .innerJoin(users, eq(countryGuessGames.userId, users.id))
    .innerJoin(
      roundScores,
      eq(roundScores.gameId, countryGuessGames.id),
    )
    .where(
      and(
        isNotNull(countryGuessGames.finishedAt),
        period === "weekly"
          ? gte(countryGuessGames.finishedAt, getWeeklyStart())
          : undefined,
      ),
    )
    .groupBy(countryGuessGames.userId, users.username)
    .orderBy(
      desc(sql`MAX(${roundScores.score})`),
      asc(users.username),
    );

  return formatLeaderboard(
    rows as LeaderboardRow[],
    currentUserId,
  );
};

// GET /api/leaderboard?gameModeId=1&period=all
// GET /api/leaderboard?gameModeId=1&period=weekly
leaderboardRouter.get("/", async (req, res) => {
  const rawGameModeId = req.query.gameModeId;
  const rawPeriod = req.query.period ?? "all";

  if (
    typeof rawGameModeId !== "string" ||
    !/^[1-9]\d{0,5}$/.test(rawGameModeId)
  ) {
    res.status(400).json({
      error: "Parameter gameModeId mora biti pozitivno celo število",
    });
    return;
  }

  if (
    typeof rawPeriod !== "string" ||
    !["all", "weekly"].includes(rawPeriod)
  ) {
    res.status(400).json({
      error: "Parameter period mora biti 'all' ali 'weekly'",
    });
    return;
  }

  const mode = await findGameModeById(Number(rawGameModeId));
  if (!mode) {
    res.status(400).json({
      error: `Način igre ${rawGameModeId} ne obstaja`,
    });
    return;
  }

  const period = rawPeriod as LeaderboardPeriod;
  const currentUserId = res.locals.userId as string | undefined;

  let leaderboard: ReturnType<typeof formatLeaderboard> = [];

  switch (mode.kind) {
    case "map":
      leaderboard = await getGameSessionLeaderboard(
        mode.slug,
        period,
        currentUserId,
      );
      break;

    case "country_guess":
      leaderboard = await getCountryGuessLeaderboard(
        period,
        currentUserId,
      );
      break;

    case "mixed":
      leaderboard = await getGameSessionLeaderboard(
        mode.slug,
        period,
        currentUserId,
      );
      break;
  }

  res.json(leaderboard);
});
