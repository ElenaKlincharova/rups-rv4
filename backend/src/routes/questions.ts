import { and, eq, sql } from "drizzle-orm";
import { Router } from "express";
import { db } from "../db/index.js";
import { gameAnswers, gameSessionQuestions, questions, gameSessions } from "../db/schema.js";
import { scoreAnswer, scoreCountryAnswer, scoreShapeAnswer, type LngLat } from "../scoring.js";
import { getQuestionShape } from "../featureShapes.js";

const QUESTIONS_PER_GAME = 10;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Način igre na frontendu in kategorija vprašanj, ki jo uporablja
const gameModeCategories = {
  cities: "capitals",
  countries: "countries",
} as const;

const isGameMode = (value: unknown): value is keyof typeof gameModeCategories =>
  typeof value === "string" && Object.hasOwn(gameModeCategories, value);

const isLngLat = (value: unknown): value is LngLat => {
  const { lng, lat } = (value ?? {}) as Record<string, unknown>;
  return (
    typeof lng === "number" &&
    Number.isFinite(lng) &&
    typeof lat === "number" &&
    Number.isFinite(lat) &&
    Math.abs(lng) <= 180 &&
    Math.abs(lat) <= 90
  );
};

export const questionsRouter = Router();

questionsRouter.get("/", async (req, res) => {
  const { type } = req.query;
  if (!isGameMode(type)) {
    res.status(400).json({ error: `Parameter type mora biti eden od: ${Object.keys(gameModeCategories).join(", ")}` });
    return;
  }

  // Brez lng in lat, da pravilni odgovor ni viden pred oddajo
  const rows = await db
    .select({
      id: questions.id,
      prompt: questions.prompt,
      hint: questions.hint,
      fact: questions.fact,
    })
    .from(questions)
    .where(eq(questions.category, gameModeCategories[type]))
    .orderBy(sql`random()`)
    .limit(QUESTIONS_PER_GAME);

  res.json(rows);
});

questionsRouter.post("/check", async (req, res) => {
  const { gameId, questionId, answer } = (req.body ?? {}) as Record<string, unknown>;

  if (
    typeof gameId !== "string" ||
    !UUID_PATTERN.test(gameId) ||
    typeof questionId !== "number" ||
    !Number.isInteger(questionId) ||
    !isLngLat(answer)
  ) {
    res.status(400).json({
      error: "Telo zahteve mora vsebovati veljaven gameId, questionId in answer z lng in lat",
    });
    return;
  }

  const result = await db.transaction(async (tx) => {
    // Preverimo in zaklenemo igralno sejo
    const [session] = await tx
      .select()
      .from(gameSessions)
      .where(eq(gameSessions.id, gameId))
      .for("update");

    if (!session) {
      return {
        status: 404 as const,
        body: { error: "Igralna seja ne obstaja" },
      };
    }

    if (session.finishedAt) {
      return {
        status: 409 as const,
        body: { error: "Igralna seja je že zaključena" },
      };
    }

    // Vprašanje mora biti vključeno v točno to igralno sejo
    const [sessionQuestion] = await tx
      .select({ questionId: gameSessionQuestions.questionId })
      .from(gameSessionQuestions)
      .where(
        and(
          eq(gameSessionQuestions.gameId, gameId),
          eq(gameSessionQuestions.questionId, questionId),
        ),
      )
      .limit(1);

    if (!sessionQuestion) {
      return { status: 404 as const, body: { error: "Vprašanje ne pripada tej igralni seji" } };
    }

    const [question] = await tx
      .select({
        lng: questions.lng,
        lat: questions.lat,
        country: questions.country,
        category: questions.category,
      })
      .from(questions)
      .where(eq(questions.id, questionId))
      .limit(1);

    if (!question) {
      return { status: 404 as const, body: { error: `Vprašanje ${questionId} ne obstaja` } };
    }

    const { country, category, ...correctAnswer } = question;

    const shape = getQuestionShape(questionId);

    const isShapeQuestion =
      (category === "rivers" && shape?.type === "river") ||
      (category === "landforms" && shape?.type === "mountain");

    const score = country
      ? scoreCountryAnswer(answer, correctAnswer, country)
      : isShapeQuestion && shape
        ? scoreShapeAnswer(answer, shape.coordinates)
        : scoreAnswer(answer, correctAnswer);

    // UNIQUE(game_id, question_id) in ON CONFLICT varno preprečita podvojeni odgovor tudi pri dveh sočasnih zahtevah
    const [savedAnswer] = await tx
      .insert(gameAnswers)
      .values({
        gameId,
        questionId: questionId,
        answerLng: answer.lng,
        answerLat: answer.lat,
        distanceKm: score.distanceKm,
        correctness: score.correctness,
        points: score.points,
      })
      .onConflictDoNothing({
        target: [gameAnswers.gameId, gameAnswers.questionId],
      })
      .returning({ id: gameAnswers.id });

    if (!savedAnswer) {
      return {
        status: 409 as const,
        body: { error: "Na to vprašanje je bilo v tej igralni seji že odgovorjeno" },
      };
    }

    return {
      status: 200 as const,
      body: { correctAnswer, ...score },
    };
  });

  res.status(result.status).json(result.body);
});
