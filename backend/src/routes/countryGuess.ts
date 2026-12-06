import { and, asc, eq, ne, sql } from "drizzle-orm";
import { Router } from "express";
import { optionalAuth, requireAuth } from "../auth.js";
import { claimCompletedGame } from "../gameClaims.js";
import { db } from "../db/index.js";
import { countryGuessGames, countryGuessRounds, guessCountries } from "../db/schema.js";
import { isAcceptedCountryName } from "../countryGuess.js";
import { awardGameXp } from "../xp.js";

const QUESTIONS_PER_GAME = 10;
const MAX_ANSWER_LENGTH = 100;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

const httpError = (status: number, message: string) => Object.assign(new Error(message), { status });

// Zaklene igro, da se hkratni zahtevi za isto igro ne prepletata
const lockGame = async (tx: Transaction, gameId: string) => {
  const [game] = UUID_PATTERN.test(gameId)
    ? await tx.select().from(countryGuessGames).where(eq(countryGuessGames.id, gameId)).for("update")
    : [];
  if (!game) {
    throw httpError(404, `Igra ${gameId} ne obstaja`);
  }
  return game;
};

const lockRunningGame = async (tx: Transaction, gameId: string) => {
  const game = await lockGame(tx, gameId);
  if (game.finishedAt) {
    throw httpError(409, "Igra je že končana");
  }
  if (game.pausedAt) {
    throw httpError(409, "Igra je začasno ustavljena");
  }
  return game;
};

const pendingRounds = (tx: Transaction, gameId: string) =>
  tx
    .select({
      position: countryGuessRounds.position,
      countryId: countryGuessRounds.countryId,
      name: guessCountries.name,
      aliases: guessCountries.aliases,
    })
    .from(countryGuessRounds)
    .innerJoin(guessCountries, eq(countryGuessRounds.countryId, guessCountries.id))
    .where(and(eq(countryGuessRounds.gameId, gameId), eq(countryGuessRounds.status, "pending")))
    .orderBy(asc(countryGuessRounds.position));

type PendingRound = Awaited<ReturnType<typeof pendingRounds>>[number];

// Igralec lahko odgovarja samo na trenutno državo, zato se vrstni red igre ne more pokvariti
const requireCurrentRound = (pending: PendingRound[], questionId: unknown) => {
  const [round] = pending;
  if (!round || round.countryId !== questionId) {
    throw httpError(409, `Država ${questionId} ni trenutno vprašanje te igre`);
  }
  return round;
};

type Game = typeof countryGuessGames.$inferSelect;

const pausedTimeSoFar = (game: { pausedAt: Date | null; pausedMs: number }, now: Date) =>
  game.pausedMs + (game.pausedAt ? now.getTime() - game.pausedAt.getTime() : 0);

const finishGame = async (tx: Transaction, game: Game, now = new Date()) => {
  const correctCount = await tx.$count(
    countryGuessRounds,
    and(
      eq(countryGuessRounds.gameId, game.id),
      eq(countryGuessRounds.status, "correct"),
    ),
  );
  const pausedMs = pausedTimeSoFar(game, now);
  const [finished] = await tx
    .update(countryGuessGames)
    .set({
      finishedAt: now,
      pausedAt: null,
      pausedMs,
      correctCount,
      durationMs: now.getTime() - game.startedAt.getTime() - pausedMs,
    })
    .where(eq(countryGuessGames.id, game.id))
    .returning();

  // XP dodelimo samo ob prvem zaključku igre
  await awardGameXp(tx, game.userId, correctCount, 0);

  return finished;
};

const endRound = async (
  tx: Transaction,
  game: Game,
  pending: PendingRound[],
  status: "correct" | "skipped",
  lastAnswer?: string,
) => {
  const [round, ...remaining] = pending;
  await tx
    .update(countryGuessRounds)
    .set({ status, ...(lastAnswer === undefined ? {} : { lastAnswer }) })
    .where(and(eq(countryGuessRounds.gameId, game.id), eq(countryGuessRounds.position, round.position)));

  const finished = remaining.length === 0;
  if (finished) {
    await finishGame(tx, game);
  }
  return { isCorrect: status === "correct", correctAnswer: round.name, finished };
};

export const countryGuessRouter = Router();
countryGuessRouter.use(optionalAuth);

// Prevzame zaključeno guest igro Guess the Country
countryGuessRouter.post("/games/:gameId/claim", requireAuth, async (req, res) => {
  const gameIdParam = req.params.gameId;
  const gameId = Array.isArray(gameIdParam) ? gameIdParam[0] : gameIdParam;
  const userId = res.locals.userId as string;

  if (
    typeof gameId !== "string" ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(gameId)
  ) {
    res.status(400).json({ error: "Neveljaven ID igre" });
    return;
  }

  const result = await db.transaction(async (tx) => {
    // Zaklenemo igro pred preverjanjem lastništva
    const [game] = await tx
      .select({
        id: countryGuessGames.id,
        userId: countryGuessGames.userId,
        finishedAt: countryGuessGames.finishedAt,
      })
      .from(countryGuessGames)
      .where(eq(countryGuessGames.id, gameId))
      .for("update");

    return claimCompletedGame(game, userId, async () => {
      await tx
        .update(countryGuessGames)
        .set({ userId })
        .where(eq(countryGuessGames.id, gameId));
    });
  });

  res.status(result.status).json(result.body);
});

// Generira novo igro z naključnimi državami. Imena za odgovor ne pošlje, mapCountries pa frontend rabi za označevanje.
countryGuessRouter.post("/games", async (_req, res) => {
  const result = await db.transaction(async (tx) => {
    const countries = await tx
      .select({ id: guessCountries.id, mapCountries: guessCountries.mapCountries })
      .from(guessCountries)
      .orderBy(sql`random()`)
      .limit(QUESTIONS_PER_GAME);
    if (countries.length === 0) {
      throw httpError(503, "V bazi ni držav. Poženi npm run db:seed.");
    }

    const [game] = await tx.insert(countryGuessGames).values({ userId: res.locals.userId ?? null }).returning({ id: countryGuessGames.id });
    await tx.insert(countryGuessRounds).values(
      countries.map(({ id }, position) => ({ gameId: game.id, position, countryId: id })),
    );

    return {
      id: game.id,
      questions: countries.map(({ id, mapCountries }) => ({
        id,
        prompt: "Katera država je označena?",
        hint: "",
        fact: "",
        mapCountries,
      })),
    };
  });

  res.status(201).json(result);
});

countryGuessRouter.post("/games/:gameId/guess", async (req, res) => {
  const { gameId } = req.params;
  const { questionId, answer } = (req.body ?? {}) as Record<string, unknown>;
  if (
    !Number.isInteger(questionId) ||
    typeof answer !== "string" ||
    !answer.trim() ||
    answer.length > MAX_ANSWER_LENGTH
  ) {
    res.status(400).json({ error: "Telo zahteve mora vsebovati questionId in neprazen answer" });
    return;
  }

  const result = await db.transaction(async (tx) => {
    const game = await lockRunningGame(tx, gameId);
    const pending = await pendingRounds(tx, gameId);
    const round = requireCurrentRound(pending, questionId);

    if (isAcceptedCountryName(answer, [round.name, ...round.aliases])) {
      return endRound(tx, game, pending, "correct", answer);
    }

    await tx
      .update(countryGuessRounds)
      .set({ lastAnswer: answer })
      .where(and(eq(countryGuessRounds.gameId, gameId), eq(countryGuessRounds.position, round.position)));
    // Pravilnega imena ne razkrije, sicer bi ga igralec dobil z vsakim napačnim odgovorom
    return { isCorrect: false, correctAnswer: null, finished: false };
  });

  res.json(result);
});

countryGuessRouter.post("/games/:gameId/skip", async (req, res) => {
  const { gameId } = req.params;
  const { questionId } = (req.body ?? {}) as Record<string, unknown>;
  if (!Number.isInteger(questionId)) {
    res.status(400).json({ error: "Telo zahteve mora vsebovati questionId" });
    return;
  }

  const result = await db.transaction(async (tx) => {
    const game = await lockRunningGame(tx, gameId);
    const pending = await pendingRounds(tx, gameId);
    requireCurrentRound(pending, questionId);
    return endRound(tx, game, pending, "skipped");
  });

  res.json(result);
});

countryGuessRouter.post("/games/:gameId/pause", async (req, res) => {
  const { gameId } = req.params;
  await db.transaction(async (tx) => {
    const game = await lockGame(tx, gameId);
    if (game.finishedAt) {
      throw httpError(409, "Igra je že končana");
    }
    if (!game.pausedAt) {
      await tx.update(countryGuessGames).set({ pausedAt: new Date() }).where(eq(countryGuessGames.id, gameId));
    }
  });

  res.json({ gameId });
});

countryGuessRouter.post("/games/:gameId/resume", async (req, res) => {
  const { gameId } = req.params;
  await db.transaction(async (tx) => {
    const game = await lockGame(tx, gameId);
    if (game.finishedAt) {
      throw httpError(409, "Igra je že končana");
    }
    if (game.pausedAt) {
      await tx
        .update(countryGuessGames)
        .set({ pausedAt: null, pausedMs: pausedTimeSoFar(game, new Date()) })
        .where(eq(countryGuessGames.id, gameId));
    }
  });

  res.json({ gameId });
});

// Konča igro, tudi predčasno, in vrne rezultat. Lahko se pokliče večkrat.
countryGuessRouter.post("/games/:gameId/finish", async (req, res) => {
  const { gameId } = req.params;
  const result = await db.transaction(async (tx) => {
    let game = await lockGame(tx, gameId);
    if (!game.finishedAt) {
      game = await finishGame(tx, game);
    }

    const totalQuestions = await tx.$count(countryGuessRounds, eq(countryGuessRounds.gameId, gameId));
    // Samo odigrane države; imen držav, do katerih igralec ni prišel, ne razkrije
    const rounds = await tx
      .select({
        questionId: countryGuessRounds.countryId,
        correctAnswer: guessCountries.name,
        submittedAnswer: countryGuessRounds.lastAnswer,
        status: countryGuessRounds.status,
      })
      .from(countryGuessRounds)
      .innerJoin(guessCountries, eq(countryGuessRounds.countryId, guessCountries.id))
      .where(and(eq(countryGuessRounds.gameId, gameId), ne(countryGuessRounds.status, "pending")))
      .orderBy(asc(countryGuessRounds.position));

    return {
      hits: rounds.filter(({ status }) => status === "correct").length,
      totalQuestions,
      elapsedMs: game.finishedAt!.getTime() - game.startedAt.getTime() - game.pausedMs,
      rounds: rounds.map(({ status, ...round }) => ({ ...round, isCorrect: status === "correct" })),
    };
  });

  res.json(result);
});