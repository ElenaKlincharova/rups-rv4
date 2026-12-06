import { and, asc, eq, inArray, isNotNull, sql } from "drizzle-orm";
import { Router } from "express";
import { optionalAuth } from "../auth.js";
import { db } from "../db/index.js";
import {
  gameAnswers,
  gameModes,
  gameSessionQuestions,
  gameSessions,
  questions,
} from "../db/schema.js";
import {
  normalizeMixedAnswer,
  scoreGeopoliticsCountry,
  scoreHistoricalLandmarkLocation,
  scoreMapFeatureAnswer,
  scoreMixedShapeAnswer,
} from "../mixedGameLogic.js";
import type { LngLat } from "../scoring.js";
import { continentFilterError, noQuestionsForContinentError, parseContinentFilter } from "../continents.js";

const QUESTIONS_PER_GAME = 10;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const LANDMARK_MODE = "historical_landmarks";
const GEOPOLITICS_MODE = "geopolitics";
const IMAGE_RECOGNITION_MODE = "image_recognition";
const RIVERS_MODE = "rivers";
const MOUNTAINS_MODE = "mountains";
type SupportedMixedMode =
  | typeof LANDMARK_MODE
  | typeof GEOPOLITICS_MODE
  | typeof IMAGE_RECOGNITION_MODE
  | typeof RIVERS_MODE
  | typeof MOUNTAINS_MODE;

type RouteResult = {
  status: number;
  body: Record<string, unknown>;
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const isSupportedMixedMode = (value: unknown): value is SupportedMixedMode =>
  value === LANDMARK_MODE ||
  value === GEOPOLITICS_MODE ||
  value === IMAGE_RECOGNITION_MODE ||
  value === RIVERS_MODE ||
  value === MOUNTAINS_MODE;

const isLngLat = (value: unknown): value is LngLat =>
  isRecord(value) &&
  typeof value.lng === "number" &&
  Number.isFinite(value.lng) &&
  Math.abs(value.lng) <= 180 &&
  typeof value.lat === "number" &&
  Number.isFinite(value.lat) &&
  Math.abs(value.lat) <= 90;

type TextAnswer = { kind: "text"; text: string };
type MapAnswer = { kind: "map"; point: LngLat };

const isTextAnswer = (value: Record<string, unknown>): value is TextAnswer =>
  value.kind === "text" &&
  typeof value.text === "string" &&
  Boolean(value.text.trim()) &&
  value.text.length <= 500;

const isMapAnswer = (value: Record<string, unknown>): value is MapAnswer =>
  value.kind === "map" && isLngLat(value.point);

const validQuestionId = (value: unknown): number | null => {
  if (typeof value !== "string" || !/^\d+$/.test(value)) return null;
  const questionId = Number(value);
  return Number.isSafeInteger(questionId) ? questionId : null;
};

export const mixedGamesRouter = Router();
mixedGamesRouter.use(optionalAuth);

mixedGamesRouter.post("/", async (req, res, next) => {
  const { slug, continent: rawContinent } = isRecord(req.body) ? req.body : {};
  if (!isSupportedMixedMode(slug)) {
    return res.status(400).json({ error: "Neveljaven način mešane igre" });
  }

  // Brez celine igra izbira vprašanja iz vsega sveta
  const filter = parseContinentFilter(rawContinent);
  if (!filter.ok) {
    return res.status(400).json({ error: continentFilterError });
  }
  const { continent } = filter;

  try {
    const [mode] = await db
      .select()
      .from(gameModes)
      .where(
        and(
          eq(gameModes.slug, slug),
          eq(gameModes.kind, "mixed"),
          eq(gameModes.active, true),
        ),
      )
      .limit(1);
    if (!mode || mode.category !== slug) {
      return res.status(404).json({ error: "Način igre ni na voljo" });
    }

    const result = await db.transaction(async (tx) => {
      const selectedQuestions = await tx
        .select({
          id: questions.id,
          prompt: questions.prompt,
          hint: questions.hint,
          answerType: questions.answerType,
          country: questions.country,
          imageUrl: questions.imageUrl,
          imageAlt: questions.imageAlt,
        })
        .from(questions)
        .where(
          and(
            eq(questions.category, slug),
            isNotNull(questions.answer),
            inArray(questions.answerType, ["point", "country", "text"]),
            continent ? eq(questions.continent, continent) : undefined,
          ),
        )
        .orderBy(sql`random()`)
        .limit(QUESTIONS_PER_GAME);

      if (selectedQuestions.length < QUESTIONS_PER_GAME && continent) {
        return { status: 404, body: { error: noQuestionsForContinentError } };
      }

      if (selectedQuestions.length < QUESTIONS_PER_GAME) {
        return {
          status: 503,
          body: { error: "Za ta način igre ni vprašanj" },
        };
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

      return {
        status: 201,
        body: {
          id: session.id,
          questions: selectedQuestions.map((question) => ({
            id: String(question.id),
            categoryId: mode.id,
            format:
              question.answerType === "point" ||
              question.answerType === "country"
                ? "map"
                : "text",
            prompt: question.prompt,
            hint: question.hint,
            ...(question.imageUrl ? { imageUrl: question.imageUrl } : {}),
            ...(question.imageAlt ? { imageAlt: question.imageAlt } : {}),
          })),
        },
      };
    });

    return res.status(result.status).json(result.body);
  } catch (error) {
    return next(error);
  }
});

mixedGamesRouter.post("/:id/answer", async (req, res, next) => {
  const { id } = req.params;
  if (!UUID_PATTERN.test(id)) {
    return res.status(400).json({ error: "Neveljaven ID igralne seje" });
  }

  const body = isRecord(req.body) ? req.body : {};
  const questionId = validQuestionId(body.questionId);
  const answer = isRecord(body.answer) ? body.answer : null;
  if (
    questionId === null ||
    !answer ||
    (!isTextAnswer(answer) && !isMapAnswer(answer))
  ) {
    return res.status(400).json({ error: "Neveljaven odgovor" });
  }

  try {
    const result = await db.transaction(async (tx): Promise<RouteResult> => {
      const [session] = await tx
        .select()
        .from(gameSessions)
        .where(eq(gameSessions.id, id))
        .for("update");
      if (!session || !isSupportedMixedMode(session.gameMode)) {
        return { status: 404, body: { error: "Igralna seja ne obstaja" } };
      }
      const mode = session.gameMode;
      if (session.finishedAt) {
        return { status: 409, body: { error: "Igralna seja je že zaključena" } };
      }

      const [round] = await tx
        .select({
          questionId: gameSessionQuestions.questionId,
          wrongGuesses: gameSessionQuestions.wrongGuesses,
          lastAnswer: gameSessionQuestions.lastAnswer,
        })
        .from(gameSessionQuestions)
        .where(
          and(
            eq(gameSessionQuestions.gameId, id),
            eq(gameSessionQuestions.questionId, questionId),
          ),
        )
        .limit(1);
      if (!round) {
        return { status: 404, body: { error: "Vprašanje ne pripada tej igri" } };
      }

      const [question] = await tx
        .select()
        .from(questions)
        .where(
          and(
            eq(questions.id, questionId),
            eq(questions.category, mode),
          ),
        )
        .limit(1);
      if (!question) {
        return { status: 404, body: { error: "Vprašanje ne obstaja" } };
      }
      if (question.answer === null) {
        return {
          status: 409,
          body: { error: "To vprašanje ni na voljo v tej igri. Začni novo igro." },
        };
      }

      const expectedKind =
        question.answerType === "point" || question.answerType === "country"
          ? "map"
          : "text";
      if (answer.kind !== expectedKind) {
        return { status: 400, body: { error: "Vrsta odgovora se ne ujema z vprašanjem" } };
      }

      const [existingAnswer] = await tx
        .select({ id: gameAnswers.id })
        .from(gameAnswers)
        .where(
          and(
            eq(gameAnswers.gameId, id),
            eq(gameAnswers.questionId, questionId),
          ),
        )
        .limit(1);
      if (existingAnswer) {
        return { status: 409, body: { error: "Vprašanje je že zaključeno" } };
      }

      if (answer.kind === "text") {
        const submittedAnswer = answer.text;
        const normalizedAnswer = normalizeMixedAnswer(submittedAnswer);
        const acceptedAnswers = [question.answer, ...question.aliases]
          .filter((name): name is string => name !== null)
          .map(normalizeMixedAnswer);

        if (!acceptedAnswers.includes(normalizedAnswer)) {
          await tx
            .update(gameSessionQuestions)
            .set({
              wrongGuesses: sql`${gameSessionQuestions.wrongGuesses} + 1`,
              lastAnswer: submittedAnswer,
            })
            .where(
              and(
                eq(gameSessionQuestions.gameId, id),
                eq(gameSessionQuestions.questionId, questionId),
              ),
            );
          return {
            status: 200,
            body: {
              correctness: "no",
              points: 0,
              isFinal: false,
              correctName: null,
              correctLocation: null,
              distanceKm: null,
              fact: null,
            },
          };
        }

        const points = Math.max(100, 1000 - 300 * round.wrongGuesses);
        const correctness = round.wrongGuesses === 0 ? "yes" : "partially";
        await tx.insert(gameAnswers).values({
          gameId: id,
          questionId,
          answerText: submittedAnswer,
          correctness,
          points,
        });

        return {
          status: 200,
          body: {
            correctness,
            points,
            isFinal: true,
            correctName: question.answer,
            correctLocation: { lng: question.lng, lat: question.lat },
            distanceKm: null,
            fact: question.fact,
          },
        };
      }

      const submittedPoint = answer.point;
      let score: ReturnType<typeof scoreHistoricalLandmarkLocation>;
      if (question.answerType === "country") {
        if (!question.country) {
          throw new Error(
            `Geopolitics question ${questionId} has no GeoJSON country name.`,
          );
        }
        score = scoreGeopoliticsCountry(submittedPoint, question.country);
      } else if (mode === RIVERS_MODE || mode === MOUNTAINS_MODE) {
        if (!question.shape) {
          throw new Error(`${mode} question ${questionId} has no shape geometry.`);
        }
        score = scoreMapFeatureAnswer(submittedPoint, question.shape);
      } else {
        score = scoreHistoricalLandmarkLocation(submittedPoint, {
          lng: question.lng,
          lat: question.lat,
        });
      }
      await tx.insert(gameAnswers).values({
        gameId: id,
        questionId,
        answerLng: submittedPoint.lng,
        answerLat: submittedPoint.lat,
        answerText: `${submittedPoint.lat.toFixed(2)}, ${submittedPoint.lng.toFixed(2)}`,
        distanceKm: score.distanceKm,
        correctness: score.correctness,
        points: score.points,
      });

      return {
        status: 200,
        body: {
          ...score,
          isFinal: true,
          correctName: question.answer,
          correctLocation: { lng: question.lng, lat: question.lat },
          fact: question.fact,
        },
      };
    });

    return res.status(result.status).json(result.body);
  } catch (error) {
    return next(error);
  }
});

mixedGamesRouter.post("/:id/skip", async (req, res, next) => {
  const { id } = req.params;
  if (!UUID_PATTERN.test(id)) {
    return res.status(400).json({ error: "Neveljaven ID igralne seje" });
  }
  const questionId = validQuestionId(
    isRecord(req.body) ? req.body.questionId : undefined,
  );
  if (questionId === null) {
    return res.status(400).json({ error: "Neveljaven ID vprašanja" });
  }

  try {
    const result = await db.transaction(async (tx): Promise<RouteResult> => {
      const [session] = await tx
        .select()
        .from(gameSessions)
        .where(eq(gameSessions.id, id))
        .for("update");
      if (!session || !isSupportedMixedMode(session.gameMode)) {
        return { status: 404, body: { error: "Igralna seja ne obstaja" } };
      }
      const mode = session.gameMode;
      if (session.finishedAt) {
        return { status: 409, body: { error: "Igralna seja je že zaključena" } };
      }

      const [round] = await tx
        .select({
          questionId: gameSessionQuestions.questionId,
          lastAnswer: gameSessionQuestions.lastAnswer,
        })
        .from(gameSessionQuestions)
        .where(
          and(
            eq(gameSessionQuestions.gameId, id),
            eq(gameSessionQuestions.questionId, questionId),
          ),
        )
        .limit(1);
      if (!round) {
        return { status: 404, body: { error: "Vprašanje ne pripada tej igri" } };
      }

      const [question] = await tx
        .select()
        .from(questions)
        .where(
          and(
            eq(questions.id, questionId),
            eq(questions.category, mode),
          ),
        )
        .limit(1);
      if (!question) {
        return { status: 404, body: { error: "Vprašanje ne obstaja" } };
      }
      if (question.answer === null) {
        throw new Error(`Mixed-game question ${questionId} has no canonical answer.`);
      }

      const [existingAnswer] = await tx
        .select({ id: gameAnswers.id })
        .from(gameAnswers)
        .where(
          and(
            eq(gameAnswers.gameId, id),
            eq(gameAnswers.questionId, questionId),
          ),
        )
        .limit(1);
      if (existingAnswer) {
        return { status: 409, body: { error: "Vprašanje je že zaključeno" } };
      }

      await tx.insert(gameAnswers).values({
        gameId: id,
        questionId,
        answerText: round.lastAnswer,
        correctness: "no",
        points: 0,
      });

      return {
        status: 200,
        body: {
          correctness: "no",
          points: 0,
          isFinal: true,
          correctName: question.answer,
          correctLocation: { lng: question.lng, lat: question.lat },
          distanceKm: null,
          fact: question.fact,
        },
      };
    });

    return res.status(result.status).json(result.body);
  } catch (error) {
    return next(error);
  }
});

mixedGamesRouter.post("/:id/finish", async (req, res, next) => {
  const { id } = req.params;
  if (!UUID_PATTERN.test(id)) {
    return res.status(400).json({ error: "Neveljaven ID igralne seje" });
  }

  try {
    const result = await db.transaction(async (tx): Promise<RouteResult> => {
      const [session] = await tx
        .select()
        .from(gameSessions)
        .where(eq(gameSessions.id, id))
        .for("update");
      if (!session || !isSupportedMixedMode(session.gameMode)) {
        return { status: 404, body: { error: "Igralna seja ne obstaja" } };
      }
      if (session.finishedAt) {
        return { status: 409, body: { error: "Igralna seja je že zaključena" } };
      }

      const rounds = await tx
        .select({
          questionId: questions.id,
          prompt: questions.prompt,
          correctName: questions.answer,
          submittedAnswer: gameAnswers.answerText,
          correctness: gameAnswers.correctness,
          points: gameAnswers.points,
        })
        .from(gameAnswers)
        .innerJoin(
          gameSessionQuestions,
          and(
            eq(gameSessionQuestions.gameId, gameAnswers.gameId),
            eq(gameSessionQuestions.questionId, gameAnswers.questionId),
          ),
        )
        .innerJoin(questions, eq(questions.id, gameAnswers.questionId))
        .where(eq(gameAnswers.gameId, id))
        .orderBy(asc(gameSessionQuestions.position));

      const roundsWithCorrectNames = rounds.map((round) => {
        if (round.correctName === null) {
          throw new Error(`Mixed game ${id} contains a question without an answer.`);
        }
        return { ...round, correctName: round.correctName };
      });

      const totalPoints = roundsWithCorrectNames.reduce((sum, round) => sum + round.points, 0);
      const correctAnswers = roundsWithCorrectNames.filter((round) => round.correctness === "yes").length;
      const finishedAt = new Date();
      await tx
        .update(gameSessions)
        .set({ finishedAt, totalPoints, correctAnswers })
        .where(eq(gameSessions.id, id));

      return {
        status: 200,
        body: {
          totalPoints,
          correctAnswers,
          rounds: roundsWithCorrectNames.map((round) => ({
            questionId: String(round.questionId),
            prompt: round.prompt,
            correctName: round.correctName,
            submittedAnswer: round.submittedAnswer,
            isCorrect: round.correctness === "yes",
            points: round.points,
          })),
        },
      };
    });

    return res.status(result.status).json(result.body);
  } catch (error) {
    return next(error);
  }
});
