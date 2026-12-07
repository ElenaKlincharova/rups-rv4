import { and, eq, sql } from "drizzle-orm";
import { Router } from "express";
import { db } from "../db/index.js";
import { optionalAuth, requireAuth } from "../auth.js";
import { gameSessionQuestions, gameSessions, questions, gameAnswers } from "../db/schema.js";
import { findMapGameMode } from "../gameModes.js";
import { claimCompletedGame } from "../gameClaims.js";
import { continentFilterError, noQuestionsForContinentError, parseContinentFilter } from "../continents.js";
import { awardGameXp } from "../xp.js";

const QUESTIONS_PER_GAME = 10;


export const gamesRouter = Router();
gamesRouter.use(optionalAuth);

// POST /api/games
// Ustvari sejo, izbere vprašanja in shrani njihov vrstni red
gamesRouter.post("/", async (req, res) => {
  const { type, continent: rawContinent } = (req.body ?? {}) as Record<string, unknown>;

  // Načini igre so v tabeli game_modes, frontend pošlje njihovo ime, npr. "cities"
  const mode = await findMapGameMode(type);
  if (!mode) {
    res.status(400).json({ error: "Polje type mora biti ime načina igre na zemljevidu" });
    return;
  }

  const { category } = mode;
  
  // Brez celine igra izbira vprašanja iz vsega sveta
  const filter = parseContinentFilter(rawContinent);
  if (!filter.ok) {
    res.status(400).json({ error: continentFilterError });
    return;
  }
  const { continent } = filter;

  const result = await db.transaction(async (tx) => {
    const selectedQuestions = await tx
      .select({
        id: questions.id,
        prompt: questions.prompt,
        hint: questions.hint,
        fact: questions.fact,
      })
      .from(questions)
      .where(and(eq(questions.category, category), continent ? eq(questions.continent, continent) : undefined))
      .orderBy(sql`random()`)
      .limit(QUESTIONS_PER_GAME);

    if (selectedQuestions.length < QUESTIONS_PER_GAME) {
      const error = Object.assign(
        new Error(
          continent
            ? noQuestionsForContinentError
            : `Za način igre '${mode.slug}' ni dovolj vprašanj v podatkovni bazi`,
        ),
        { status: continent ? 404 : 503 },
      );
      throw error;
    }

    const [session] = await tx
      .insert(gameSessions)
      .values({
        gameMode: mode.slug,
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
      // Zaklenemo igralno sejo, da med zaključevanjem ne more biti dodan nov odgovor
      const [session] = await tx
        .select()
        .from(gameSessions)
        .where(eq(gameSessions.id, id))
        .for("update");

      if (!session) {
        return {
          status: 404,
          body: { error: "Igralna seja ne obstaja" },
        };
      }

      if (session.finishedAt) {
        return {
          status: 409,
          body: { error: "Igralna seja je že zaključena" },
        };
      }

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
          partialAnswers: sql<number>`
            COUNT(*) FILTER (
              WHERE ${gameAnswers.correctness} = 'partially'
            )::int
          `,
        })
        .from(gameAnswers)
        .where(eq(gameAnswers.gameId, id));

      const totalPoints = Number(stats.totalPoints);
      const correctAnswers = Number(stats.correctAnswers);
      const partialAnswers = Number(stats.partialAnswers);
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

      // XP dodelimo znotraj iste transakcije kot zaključek igre
      const xp = await awardGameXp(
        tx,
        session.userId,
        correctAnswers,
        partialAnswers,
      );

      return {
        status: 200,
        body: {
          id,
          finishedAt,
          totalPoints,
          correctAnswers,
          ...(xp
            ? {
                xpAwarded: xp.earnedXp,
                totalXp: xp.totalXp,
                level: xp.level,
                unlockedAchievements: xp.unlockedAchievements,
              }
            : {}),
        },
      };
    });

    return res.status(result.status).json(result.body);
  } catch (error) {
    next(error);
  }
});


// Prevzame zaključeno guest igro in jo poveže s prijavljenim uporabnikom
gamesRouter.post("/:id/claim", requireAuth, async (req, res) => {
  const idParam = req.params.id;
  const id = Array.isArray(idParam) ? idParam[0] : idParam;
  const userId = res.locals.userId as string;

  if (
    typeof id !== "string" ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)
  ) {
    res.status(400).json({ error: "Neveljaven ID igralne seje" });
    return;
  }

  const result = await db.transaction(async (tx) => {
    // Zaklenemo igro, da dva uporabnika ne moreta hkrati prevzeti iste igre
    const [session] = await tx
      .select({
        id: gameSessions.id,
        userId: gameSessions.userId,
        finishedAt: gameSessions.finishedAt,
      })
      .from(gameSessions)
      .where(eq(gameSessions.id, id))
      .for("update");

    return claimCompletedGame(session, userId, async () => {
      await tx
        .update(gameSessions)
        .set({ userId })
        .where(eq(gameSessions.id, id));
    });
  });

  res.status(result.status).json(result.body);
});
