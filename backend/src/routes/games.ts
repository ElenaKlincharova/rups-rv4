import { eq, sql } from "drizzle-orm";
import { Router } from "express";
import { db } from "../db/index.js";
import { optionalAuth } from "../auth.js";
import { gameSessionQuestions, gameSessions, questions, gameAnswers } from "../db/schema.js";

const QUESTIONS_PER_GAME = 10;

// Igralni način frontend pošlje kot "cities" ali "countries"
const gameModeCategories = {
  cities: "capitals",
  countries: "countries",
} as const;

type GameMode = keyof typeof gameModeCategories;
const isGameMode = (value: unknown): value is GameMode =>
  typeof value === "string" && Object.hasOwn(gameModeCategories, value);

export const gamesRouter = Router();
gamesRouter.use(optionalAuth);

// POST /api/games
// Ustvari sejo, izbere vprašanja in shrani njihov vrstni red
gamesRouter.post("/", async (req, res) => {
  const { type } = (req.body ?? {}) as Record<string, unknown>;

  if (!isGameMode(type)) {
    res.status(400).json({ error: "Polje type mora biti 'cities' ali 'countries'" });
    return;
  }

  const category = gameModeCategories[type];

  const result = await db.transaction(async (tx) => {
    const selectedQuestions = await tx
      .select({
        id: questions.id,
        prompt: questions.prompt,
        hint: questions.hint,
        fact: questions.fact,
      })
      .from(questions)
      .where(eq(questions.category, category))
      .orderBy(sql`random()`)
      .limit(QUESTIONS_PER_GAME);

    if (selectedQuestions.length === 0) {
      const error = Object.assign(new Error(`Za način igre '${type}' ni vprašanj v podatkovni bazi`), { status: 503 });
      throw error;
    }

    const [session] = await tx
      .insert(gameSessions)
      .values({
        gameMode: type,
        userId: res.locals.userId ?? null,
      })
      .returning({ id: gameSessions.id });

    await tx.insert(gameSessionQuestions).values(
      selectedQuestions.map((question, position) => ({
        gameId: session.id,
        questionId: question.id,
        position,
      })),
    );

    return { id: session.id, questions: selectedQuestions };
  });

  res.status(201).json(result);
});

// POST api/games/:id/finish
gamesRouter.post("/:id/finish", async (req, res, next) => {
  const { id } = req.params;

  if (
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)
  ) {
    return res.status(400).json({
      error: "Neveljaven ID igralne seje",
    });
  }

  try {
    const result = await db.transaction(async (tx) => {
      // Zaklenemo igralno sejo, da med zaključevanjem ne more biti dodan nov odgovor.
      const [session] = await tx
        .select()
        .from(gameSessions)
        .where(eq(gameSessions.id, id))
        .for("update");

      if (!session) {
        return {
          status: 404,
          body: {
            error: "Igralna seja ne obstaja",
          },
        };
      }

      if (session.finishedAt) {
        return {
          status: 409,
          body: {
            error: "Igralna seja je že zaključena",
          },
        };
      }

      // Izračunamo rezultat iz shranjenih odgovorov
      const [stats] = await tx
        .select({
          totalPoints: sql<number>`
            COALESCE(SUM(${gameAnswers.points}), 0)::int
          `,
          correctAnswers: sql<number>`
            COUNT(*) FILTER (
              WHERE ${gameAnswers.correctness} = 'yes'
            )::int
          `,
        })
        .from(gameAnswers)
        .where(eq(gameAnswers.gameId, id));

      const totalPoints = Number(stats.totalPoints);
      const correctAnswers = Number(stats.correctAnswers);
      const finishedAt = new Date();

      // Shranimo končni rezultat in čas zaključka
      await tx
        .update(gameSessions)
        .set({
          finishedAt,
          totalPoints,
          correctAnswers,
        })
        .where(eq(gameSessions.id, id));

      return {
        status: 200,
        body: {
          id,
          finishedAt,
          totalPoints,
          correctAnswers,
        },
      };
    });

    return res.status(result.status).json(result.body);
  } catch (error) {
    next(error);
  }
});