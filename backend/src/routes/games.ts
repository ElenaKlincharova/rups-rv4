import { eq, sql } from "drizzle-orm";
import { Router } from "express";
import { db } from "../db/index.js";
import { gameSessionQuestions, gameSessions, questions } from "../db/schema.js";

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
      .values({ gameMode: type })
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
