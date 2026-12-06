import { and, asc, eq, inArray, sql, isNotNull, ne, or } from "drizzle-orm";
import { Router } from "express";
import { optionalAuth } from "../auth.js";
import { db } from "../db/index.js";
import {
  gameAnswers,
  gameModes,
  gameSessionQuestions,
  gameSessions,
  questions,
  dailyChallenges,
  dailyChallengeQuestions,
  dailyChallengeAttempts,
  challenges,
  users,
} from "../db/schema.js";
import {
  normalizeMixedAnswer,
  scoreGeopoliticsCountry,
  scoreHistoricalLandmarkLocation,
  scoreMapFeatureAnswer,
} from "../mixedGameLogic.js";
import type { LngLat } from "../scoring.js";
import { getDailyDateKey, selectDailyQuestions } from "../dailyChallenge.js";
import { scoreAnswer } from "../scoring.js";
import { continentFilterError, noQuestionsForContinentError, parseContinentFilter } from "../continents.js";
import { awardGameXp } from "../xp.js";
import { checkAchievements } from "../achievements.js";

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

const isSupportedSessionMode = (value: unknown): value is SupportedMixedMode | "daily" =>
  value === "daily" || isSupportedMixedMode(value);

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

// GET /api/mixed-games/daily
mixedGamesRouter.get("/daily", async (req, res, next) => {
  const challengeDate = getDailyDateKey();
  const userId = res.locals.userId ?? null;

  try {
    const result = await db.transaction(async (tx) => {
      // Zagotovimo da za današnji datum obstaja zapis dnevnega izziva
      await tx
        .insert(dailyChallenges)
        .values({ challengeDate })
        .onConflictDoNothing();

      // Zaklenemo dnevni izziv da sočasni zahtevki ne ustvarijo različnih vprašanj
      await tx
        .select({
          challengeDate: dailyChallenges.challengeDate,
        })
        .from(dailyChallenges)
        .where(eq(dailyChallenges.challengeDate, challengeDate))
        .for("update");

      // Preverimo, ali je prijavljeni uporabnik izziv že odigral
      let attempt: {
        score: number | null;
        correctAnswers: number | null;
        finishedAt: Date | null;
      } | null = null;

      if (userId) {
        const [existingAttempt] = await tx
          .select({
            score: dailyChallengeAttempts.score,
            correctAnswers: dailyChallengeAttempts.correctAnswers,
            finishedAt: dailyChallengeAttempts.finishedAt,
          })
          .from(dailyChallengeAttempts)
          .where(
            and(
              eq(dailyChallengeAttempts.userId, userId),
              eq(dailyChallengeAttempts.challengeDate, challengeDate),
            ),
          )
          .limit(1);

        attempt = existingAttempt ?? null;
      }

      // Pridobimo vprašanja ki so že shranjena za današnji izziv
      let selectedQuestions = await tx
        .select({
          id: questions.id,
          category: questions.category,
          categoryId: gameModes.id,
          prompt: questions.prompt,
          hint: questions.hint,
          answerType: questions.answerType,
          imageUrl: questions.imageUrl,
          imageAlt: questions.imageAlt,
        })
        .from(dailyChallengeQuestions)
        .innerJoin(
          questions,
          eq(dailyChallengeQuestions.questionId, questions.id),
        )
        .innerJoin(
          gameModes,
          eq(gameModes.category, questions.category),
        )
        .where(
          eq(dailyChallengeQuestions.challengeDate, challengeDate),
        )
        .orderBy(asc(dailyChallengeQuestions.position));

      // Če vprašanja še niso shranjena, ustvarimo današnji izziv
      if (selectedQuestions.length !== QUESTIONS_PER_GAME) {
        // Odstranimo morebitna nepopolna vprašanja
        await tx
          .delete(dailyChallengeQuestions)
          .where(
            eq(dailyChallengeQuestions.challengeDate, challengeDate),
          );

        const candidates = await tx
          .select({
            id: questions.id,
            category: questions.category,
            categoryId: gameModes.id,
            prompt: questions.prompt,
            hint: questions.hint,
            answerType: questions.answerType,
            country: questions.country,
            imageUrl: questions.imageUrl,
            imageAlt: questions.imageAlt,
          })
          .from(questions)
          .innerJoin(
            gameModes,
            eq(gameModes.category, questions.category),
          )
          .where(
            and(
              eq(gameModes.active, true),
              isNotNull(questions.answer),
              inArray(questions.answerType, ["point", "country", "text"]),
              ne(questions.category, "guess_country"),
            ),
          )
          .orderBy(
            asc(questions.category),
            asc(questions.id),
          );

        try {
          selectedQuestions = selectDailyQuestions(
            candidates,
            challengeDate,
            QUESTIONS_PER_GAME,
          );
        } catch {
          return {
            status: 503,
            body: {
              error: "Za dnevni izziv trenutno ni dovolj vprašanj.",
            },
          };
        }

        // Izbrana vprašanja shranimo, da jih bodo vsi uporabniki dobili v istem vrstnem redu
        await tx.insert(dailyChallengeQuestions).values(
          selectedQuestions.map((question, position) => ({
            challengeDate,
            position,
            questionId: question.id,
          })),
        );
      }

      return {
        status: 200,
        body: {
          date: challengeDate,
          alreadyPlayed: attempt !== null,
          attempt,
          questions: selectedQuestions.map((question) => ({
            id: String(question.id),
            categoryId: question.categoryId,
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

mixedGamesRouter.post("/", async (req, res, next) => {
  const { slug, continent: rawContinent } = isRecord(req.body) ? req.body : {};
  const isDaily = slug === "daily";

  if (!isDaily && !isSupportedMixedMode(slug)) {
    return res.status(400).json({ error: "Neveljaven način mešane igre" });
  }

  // Dnevni izziv vedno uporablja vprašanja iz vsega sveta
  const filter = parseContinentFilter(isDaily ? undefined : rawContinent);
  if (!filter.ok) {
    return res.status(400).json({ error: continentFilterError });
  }
  const { continent } = filter;

  try {
    if (!isDaily) {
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
    }

    const result = await db.transaction(async (tx) => {

      const conditions = [
        eq(gameModes.active, true),
        isNotNull(questions.answer),
        inArray(questions.answerType, ["point", "country", "text"]),
      ];

      if (isDaily) {
        conditions.push(ne(questions.category, "guess_country"));
      } else {
        conditions.push(eq(questions.category, slug as SupportedMixedMode));
      }

      if (continent) {
        conditions.push(eq(questions.continent, continent));
      }

      const query = tx
        .select({
          id: questions.id,
          category: questions.category,
          categoryId: gameModes.id,
          prompt: questions.prompt,
          hint: questions.hint,
          answerType: questions.answerType,
          country: questions.country,
          imageUrl: questions.imageUrl,
          imageAlt: questions.imageAlt,
        })
        .from(questions)
        .innerJoin(
          gameModes,
          eq(gameModes.category, questions.category),
        )
        .where(and(...conditions));

      let selectedQuestions;
      const userId = res.locals.userId ?? null;
      let dailyChallengeDate: string | null = null;

      if (isDaily) {
        const challengeDate = getDailyDateKey();
        dailyChallengeDate = challengeDate;

        // Zagotovimo da za današnji datum obstaja zapis dnevnega izziva
        await tx
          .insert(dailyChallenges)
          .values({ challengeDate })
          .onConflictDoNothing();

        // Zaklenemo zapis da sočasni zahtevki ne ustvarijo različnih izzivov
        await tx
          .select({
            challengeDate: dailyChallenges.challengeDate,
          })
          .from(dailyChallenges)
          .where(eq(dailyChallenges.challengeDate, challengeDate))
          .for("update");
        
        // Preverimo ali je prijavljeni uporabnik današnji izziv že začel
        if (userId) {
          const [existingAttempt] = await tx
            .select({ gameId: dailyChallengeAttempts.gameId })
            .from(dailyChallengeAttempts)
            .where(
              and(
                eq(dailyChallengeAttempts.userId, userId),
                eq(dailyChallengeAttempts.challengeDate, challengeDate),
              ),
            )
            .limit(1);

          if (existingAttempt) {
            return {
              status: 409,
              body: {
                error: "Današnji dnevni izziv si že odigral.",
              },
            };
          }
        }

        // Preverimo ali so vprašanja za današnji izziv že shranjena
        const savedQuestions = await tx
          .select({
            id: questions.id,
            category: questions.category,
            categoryId: gameModes.id,
            prompt: questions.prompt,
            hint: questions.hint,
            answerType: questions.answerType,
            country: questions.country,
            imageUrl: questions.imageUrl,
            imageAlt: questions.imageAlt
          })
          .from(dailyChallengeQuestions)
          .innerJoin(
            questions,
            eq(dailyChallengeQuestions.questionId, questions.id),
          )
          .innerJoin(
            gameModes,
            eq(gameModes.category, questions.category),
          )
          .where(
            eq(dailyChallengeQuestions.challengeDate, challengeDate),
          )
          .orderBy(asc(dailyChallengeQuestions.position));

        selectedQuestions = savedQuestions;

        // Če izziv še nima vseh vprašanj, ga ustvarimo
        if (savedQuestions.length !== QUESTIONS_PER_GAME) {
          // Odstranimo morebitna nepopolna vprašanja
          await tx
            .delete(dailyChallengeQuestions)
            .where(
              eq(dailyChallengeQuestions.challengeDate, challengeDate),
            );

          const candidates = await query.orderBy(
            asc(questions.category),
            asc(questions.id),
          );

          try {
            selectedQuestions = selectDailyQuestions(
              candidates,
              challengeDate,
              QUESTIONS_PER_GAME,
            );
          } catch {
            return {
              status: 503,
              body: {
                error: "Za dnevni izziv trenutno ni dovolj vprašanj.",
              },
            };
          }

          // Shranimo izbrana vprašanja za vse uporabnike
          await tx.insert(dailyChallengeQuestions).values(
            selectedQuestions.map((question, position) => ({
              challengeDate,
              position,
              questionId: question.id,
            })),
          );
        }
      } else {
        // Pri običajnih mešanih igrah vprašanja izberemo naključno
        selectedQuestions = await query
          .orderBy(sql`random()`)
          .limit(QUESTIONS_PER_GAME);
      }

      if (selectedQuestions.length < QUESTIONS_PER_GAME && continent) {
        return {
          status: 404,
          body: { error: noQuestionsForContinentError },
        };
      }

      if (selectedQuestions.length < QUESTIONS_PER_GAME) {
        return {
          status: 503,
          body: { error: "Za ta način igre ni dovolj vprašanj" },
        };
      }

      const [session] = await tx
        .insert(gameSessions)
        .values({
          gameMode: isDaily ? "daily" : slug,
          userId,
        })
        .returning({ id: gameSessions.id });

      // Za prijavljenega uporabnika shranimo začetek dnevnega izziva
      if (isDaily && userId && dailyChallengeDate) {
        await tx.insert(dailyChallengeAttempts).values({
          userId,
          challengeDate: dailyChallengeDate,
          gameId: session.id,
        });
      }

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
            categoryId: question.categoryId,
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
      if (!session || !isSupportedSessionMode(session.gameMode)) {
        return { status: 404, body: { error: "Igralna seja ne obstaja" } };
      }
      if (
        session.userId &&
        session.userId !== (res.locals.userId ?? null)
      ) {
        return {
          status: 403,
          body: { error: "Nimaš dovoljenja za to igralno sejo." },
        };
      }
      const mode = session.gameMode;
      const isDailyGame = mode === "daily";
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
      const questionConditions = [eq(questions.id, questionId)];
      if (!isDailyGame) {
        questionConditions.push(
          eq(questions.category, mode as SupportedMixedMode),
        );
      }

      const [question] = await tx
        .select()
        .from(questions)
        .where(and(...questionConditions))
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
      } else if (
        question.category === RIVERS_MODE ||
        question.category === MOUNTAINS_MODE
      ) {
        if (!question.shape) {
          throw new Error(
            `${question.category} question ${questionId} has no shape geometry.`,
          );
        }
        score = scoreMapFeatureAnswer(submittedPoint, question.shape);
      } else if (question.category === LANDMARK_MODE) {
        score = scoreHistoricalLandmarkLocation(submittedPoint, {
          lng: question.lng,
          lat: question.lat,
        });
      } else {
        score = scoreAnswer(submittedPoint, {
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
      if (!session || !isSupportedSessionMode(session.gameMode)) {
        return { status: 404, body: { error: "Igralna seja ne obstaja" } };
      }
      if (
        session.userId &&
        session.userId !== (res.locals.userId ?? null)
      ) {
        return {
          status: 403,
          body: { error: "Nimaš dovoljenja za to igralno sejo." },
        };
      }
      const mode = session.gameMode;
      const isDailyGame = mode === "daily";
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
      const questionConditions = [eq(questions.id, questionId)];
      if (!isDailyGame) {
        questionConditions.push(
          eq(questions.category, mode as SupportedMixedMode),
        );
      }

      const [question] = await tx
        .select()
        .from(questions)
        .where(and(...questionConditions))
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
      if (!session || !isSupportedSessionMode(session.gameMode)) {
        return { status: 404, body: { error: "Igralna seja ne obstaja" } };
      }
      if (
        session.userId &&
        session.userId !== (res.locals.userId ?? null)
      ) {
        return {
          status: 403,
          body: { error: "Nimaš dovoljenja za to igralno sejo." },
        };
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
          throw new Error(
            `Mixed game ${id} contains a question without an answer.`,
          );
        }
        return { ...round, correctName: round.correctName };
      });

      const totalPoints = roundsWithCorrectNames.reduce(
        (sum, round) => sum + round.points,
        0,
      );
      const correctAnswers = roundsWithCorrectNames.filter(
        (round) => round.correctness === "yes",
      ).length;
      const partialAnswers = roundsWithCorrectNames.filter(
        (round) => round.correctness === "partially",
      ).length;

      const finishedAt = new Date();
      await tx
        .update(gameSessions)
        .set({ finishedAt, totalPoints, correctAnswers })
        .where(eq(gameSessions.id, id));
      
      let friendChallengeFinished = false;
      let friendChallengeWinnerId: string | null = null;  
      let friendChallenge: typeof challenges.$inferSelect | undefined;  

      // Posodobimo rezultat igralca, če je igra del prijateljskega izziva
      [friendChallenge] = await tx
        .select()
        .from(challenges)
        .where(
          or(
            eq(challenges.challengerGameId, id),
            eq(challenges.opponentGameId, id),
          ),
        )
        .for("update");

      if (friendChallenge) {
        const isChallenger =
          friendChallenge.challengerGameId === id;

        const challengerScore = isChallenger
          ? totalPoints
          : friendChallenge.challengerScore;

        const opponentScore = isChallenger
          ? friendChallenge.opponentScore
          : totalPoints;

        const bothFinished =
          challengerScore !== null &&
          opponentScore !== null;

        let winnerId: string | null = null;

        if (bothFinished) {
          if (challengerScore > opponentScore) {
            winnerId = friendChallenge.challengerId;
          } else if (opponentScore > challengerScore) {
            winnerId = friendChallenge.opponentId;
          }
        }

        friendChallengeFinished = bothFinished;
        friendChallengeWinnerId = winnerId;

        await tx
          .update(challenges)
          .set({
            ...(isChallenger
              ? { challengerScore: totalPoints }
              : { opponentScore: totalPoints }),
            ...(bothFinished
              ? {
                  status: "finished",
                  winnerId,
                  finishedAt,
                }
              : {}),
          })
          .where(eq(challenges.id, friendChallenge.id));
      }

      // Shranimo rezultat dnevnega izziva
      if (session.gameMode === "daily" && session.userId) {
        await tx
          .update(dailyChallengeAttempts)
          .set({
            score: totalPoints,
            correctAnswers,
            finishedAt,
          })
          .where(eq(dailyChallengeAttempts.gameId, id));
      }

      // Dnevni izziv in običajne mešane igre uporabljajo enak izračun XP
      const xp = await awardGameXp(
        tx,
        session.userId,
        correctAnswers,
        partialAnswers,
      );

      // Preverimo dosežke zmagovalca prijateljskega izziva
      if (friendChallengeFinished && friendChallengeWinnerId) {
        const [winner] = await tx
          .select({
            level: users.level,
          })
          .from(users)
          .where(eq(users.id, friendChallengeWinnerId))
          .limit(1);

        if (winner) {
          const unlockedWinnerAchievements = await checkAchievements(
            tx,
            friendChallengeWinnerId,
            winner.level,
            getDailyDateKey(),
          );

          if (xp && friendChallengeWinnerId === session.userId) {
            xp.unlockedAchievements.push(...unlockedWinnerAchievements);
          }
        }
      }

      return {
        status: 200,
        body: {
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
