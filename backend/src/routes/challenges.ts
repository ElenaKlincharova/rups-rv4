import { and, asc, eq, inArray, or, sql } from "drizzle-orm";
import { Router } from "express";
import { requireAuth } from "../auth.js";
import { db } from "../db/index.js";
import {
  challenges,
  challengeQuestions,
  gameModes,
  gameSessionQuestions,
  gameSessions,
  questions,
  users,
} from "../db/schema.js";

const QUESTIONS_PER_CHALLENGE = 10;
const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const isRecord = (
  value: unknown,
): value is Record<string, unknown> =>
  typeof value === "object" &&
  value !== null &&
  !Array.isArray(value);

export const challengesRouter = Router();

challengesRouter.use(requireAuth);

const isParticipant = (
  challenge: {
    challengerId: string;
    opponentId: string;
  },
  userId: string,
) =>
  challenge.challengerId === userId ||
  challenge.opponentId === userId;

type ChallengeTransaction = Parameters<
  Parameters<typeof db.transaction>[0]
>[0];  

const expireChallenge = async (
  tx: ChallengeTransaction,
  challenge: {
    id: string;
    status: string;
    expiresAt: Date;
  },
) => {
  if (
    challenge.status !== "finished" &&
    challenge.status !== "declined" &&
    challenge.status !== "expired" &&
    challenge.expiresAt <= new Date()
  ) {
    await tx
      .update(challenges)
      .set({ status: "expired" })
      .where(eq(challenges.id, challenge.id));

    return true;
  }

  return challenge.status === "expired";
};

// POST /api/challenges
// Ustvari nov izziv za uporabnika z izbranim uporabniškim imenom
challengesRouter.post("/", async (req, res, next) => {
  const userId = res.locals.userId as string;
  const body = isRecord(req.body) ? req.body : {};
  const opponentUsername = body.opponentUsername;

  if (
    typeof opponentUsername !== "string" ||
    !opponentUsername.trim() ||
    opponentUsername.length > 50
  ) {
    return res.status(400).json({
      error: "Vnesi veljavno uporabniško ime nasprotnika.",
    });
  }

  try {
    const [opponent] = await db
      .select({
        id: users.id,
        username: users.username,
      })
      .from(users)
      .where(
        sql`lower(${users.username}) = lower(${opponentUsername.trim()})`,
      )
      .limit(1);

    if (!opponent) {
      return res.status(404).json({
        error: "Uporabnik s tem uporabniškim imenom ne obstaja.",
      });
    }

    if (opponent.id === userId) {
      return res.status(400).json({
        error: "Sam sebi ne moreš poslati izziva.",
      });
    }

    const result = await db.transaction(async (tx) => {
      // Izberemo vprašanja, ki so primerna za mešano igro
      const selectedQuestions = await tx
        .select({
          id: questions.id,
        })
        .from(questions)
        .innerJoin(
          gameModes,
          eq(gameModes.category, questions.category),
        )
        .where(
          and(
            eq(gameModes.active, true),
            sql`${questions.answer} IS NOT NULL`,
            inArray(questions.answerType, [
              "point",
              "country",
              "text",
            ]),
            sql`${questions.category} <> 'guess_country'`,
          ),
        )
        .orderBy(sql`random()`)
        .limit(QUESTIONS_PER_CHALLENGE);

      if (selectedQuestions.length < QUESTIONS_PER_CHALLENGE) {
        return {
          status: 503,
          body: {
            error: "Za izziv trenutno ni dovolj vprašanj.",
          },
        };
      }

      // Ustvarimo izziv
      const [challenge] = await tx
        .insert(challenges)
        .values({
          challengerId: userId,
          opponentId: opponent.id,
        })
        .returning({
          id: challenges.id,
          status: challenges.status,
          createdAt: challenges.createdAt,
          expiresAt: challenges.expiresAt,
        });

      // Vprašanja shranimo samo enkrat za oba igralca
      await tx.insert(challengeQuestions).values(
        selectedQuestions.map((question, position) => ({
          challengeId: challenge.id,
          questionId: question.id,
          position,
        })),
      );

      return {
        status: 201,
        body: {
          ...challenge,
          opponent: {
            id: opponent.id,
            username: opponent.username,
          },
          questionCount: selectedQuestions.length,
        },
      };
    });

    return res.status(result.status).json(result.body);
  } catch (error) {
    return next(error);
  }
});

// GET /api/challenges
// Vrne prejete in poslane izzive prijavljenega uporabnika
challengesRouter.get("/", async (req, res, next) => {
  const userId = res.locals.userId as string;

  try {
    const result = await db
      .select({
        id: challenges.id,
        challengerId: challenges.challengerId,
        opponentId: challenges.opponentId,
        status: challenges.status,
        challengerScore: challenges.challengerScore,
        opponentScore: challenges.opponentScore,
        winnerId: challenges.winnerId,
        createdAt: challenges.createdAt,
        expiresAt: challenges.expiresAt,
        finishedAt: challenges.finishedAt,
      })
      .from(challenges)
      .where(
        or(
          eq(challenges.challengerId, userId),
          eq(challenges.opponentId, userId),
        ),
      )
      .orderBy(sql`${challenges.createdAt} DESC`);

    // Posodobimo potekle izzive
    const now = new Date();

    for (const challenge of result) {
      if (
        challenge.status !== "finished" &&
        challenge.status !== "declined" &&
        challenge.status !== "expired" &&
        challenge.expiresAt <= now
      ) {
        await db
          .update(challenges)
          .set({ status: "expired" })
          .where(eq(challenges.id, challenge.id));

        challenge.status = "expired";
      }
    }

    const challengeIds = result.map((challenge) => challenge.id);
    const participantIds = [
      ...new Set(
        result.flatMap((challenge) => [
          challenge.challengerId,
          challenge.opponentId,
        ]),
      ),
    ];
    const [participants, questionCounts] = challengeIds.length
      ? await Promise.all([
          db
            .select({
              id: users.id,
              username: users.username,
            })
            .from(users)
            .where(inArray(users.id, participantIds)),
          db
            .select({
              challengeId: challengeQuestions.challengeId,
              count: sql<number>`COUNT(*)::int`,
            })
            .from(challengeQuestions)
            .where(inArray(challengeQuestions.challengeId, challengeIds))
            .groupBy(challengeQuestions.challengeId),
        ])
      : [[], []];
    const usernameById = new Map(
      participants.map((participant) => [participant.id, participant.username]),
    );
    const questionCountById = new Map(
      questionCounts.map((count) => [count.challengeId, Number(count.count)]),
    );

    return res.json({
      challenges: result.map((challenge) => ({
        ...challenge,
        challengerUsername: usernameById.get(challenge.challengerId) ?? "",
        opponentUsername: usernameById.get(challenge.opponentId) ?? "",
        questionCount: questionCountById.get(challenge.id) ?? 0,
      })),
    });
  } catch (error) {
    return next(error);
  }
});

// GET /api/challenges/:id
// Vrne podrobnosti izziva
challengesRouter.get("/:id", async (req, res, next) => {
  const userId = res.locals.userId as string;
  const { id } = req.params;

  if (!UUID_PATTERN.test(id)) {
    return res.status(400).json({
      error: "Neveljaven ID izziva.",
    });
  }

  try {
    const [challenge] = await db
      .select()
      .from(challenges)
      .where(eq(challenges.id, id))
      .limit(1);

    if (!challenge) {
      return res.status(404).json({
        error: "Izziv ne obstaja.",
      });
    }

    if (!isParticipant(challenge, userId)) {
      return res.status(403).json({
        error: "Do tega izziva nimaš dostopa.",
      });
    }

    const expired = await db.transaction((tx) =>
      expireChallenge(tx, challenge),
    );

    const savedQuestions = await db
      .select({
        position: challengeQuestions.position,
        questionId: challengeQuestions.questionId,
      })
      .from(challengeQuestions)
      .where(eq(challengeQuestions.challengeId, id))
      .orderBy(asc(challengeQuestions.position));

    return res.json({
      ...challenge,
      status: expired ? "expired" : challenge.status,
      questionCount: savedQuestions.length,
    });
  } catch (error) {
    return next(error);
  }
});

// POST /api/challenges/:id/accept
// Nasprotnik sprejme izziv
challengesRouter.post("/:id/accept", async (req, res, next) => {
  const userId = res.locals.userId as string;
  const { id } = req.params;

  if (!UUID_PATTERN.test(id)) {
    return res.status(400).json({
      error: "Neveljaven ID izziva.",
    });
  }

  try {
    const result = await db.transaction(async (tx) => {
      const [challenge] = await tx
        .select()
        .from(challenges)
        .where(eq(challenges.id, id))
        .for("update");

      if (!challenge) {
        return {
          status: 404,
          body: { error: "Izziv ne obstaja." },
        };
      }

      if (challenge.opponentId !== userId) {
        return {
          status: 403,
          body: {
            error: "Sprejme ga lahko samo uporabnik, ki je prejel izziv.",
          },
        };
      }

      if (await expireChallenge(tx, challenge)) {
        return {
          status: 409,
          body: { error: "Izziv je že potekel." },
        };
      }

      if (challenge.status !== "pending") {
        return {
          status: 409,
          body: { error: "Izziv ni več mogoče sprejeti." },
        };
      }

      const respondedAt = new Date();

      await tx
        .update(challenges)
        .set({
          status: "accepted",
          respondedAt,
        })
        .where(eq(challenges.id, id));

      return {
        status: 200,
        body: {
          id,
          status: "accepted",
          respondedAt,
        },
      };
    });

    return res.status(result.status).json(result.body);
  } catch (error) {
    return next(error);
  }
});

// POST /api/challenges/:id/decline
// Nasprotnik zavrne izziv
challengesRouter.post("/:id/decline", async (req, res, next) => {
  const userId = res.locals.userId as string;
  const { id } = req.params;

  if (!UUID_PATTERN.test(id)) {
    return res.status(400).json({
      error: "Neveljaven ID izziva.",
    });
  }

  try {
    const result = await db.transaction(async (tx) => {
      const [challenge] = await tx
        .select()
        .from(challenges)
        .where(eq(challenges.id, id))
        .for("update");

      if (!challenge) {
        return {
          status: 404,
          body: { error: "Izziv ne obstaja." },
        };
      }

      if (challenge.opponentId !== userId) {
        return {
          status: 403,
          body: {
            error: "Izziv lahko zavrne samo uporabnik, ki ga je prejel.",
          },
        };
      }

      if (await expireChallenge(tx, challenge)) {
        return {
          status: 409,
          body: { error: "Izziv je že potekel." },
        };
      }

      if (challenge.status !== "pending") {
        return {
          status: 409,
          body: { error: "Izziva ni več mogoče zavrniti." },
        };
      }

      const respondedAt = new Date();

      await tx
        .update(challenges)
        .set({
          status: "declined",
          respondedAt,
        })
        .where(eq(challenges.id, id));

      return {
        status: 200,
        body: {
          id,
          status: "declined",
          respondedAt,
        },
      };
    });

    return res.status(result.status).json(result.body);
  } catch (error) {
    return next(error);
  }
});

// POST /api/challenges/:id/start
challengesRouter.post("/:id/start", async (req, res, next) => {
  const userId = res.locals.userId as string;
  const { id } = req.params;

  if (!UUID_PATTERN.test(id)) {
    return res.status(400).json({
      error: "Neveljaven ID izziva.",
    });
  }

  try {
    const result = await db.transaction(async (tx) => {
      const [challenge] = await tx
        .select()
        .from(challenges)
        .where(eq(challenges.id, id))
        .for("update");

      if (!challenge) {
        return {
          status: 404,
          body: { error: "Izziv ne obstaja." },
        };
      }

      if (!isParticipant(challenge, userId)) {
        return {
          status: 403,
          body: { error: "Do tega izziva nimaš dostopa." },
        };
      }

      if (await expireChallenge(tx, challenge)) {
        return {
          status: 409,
          body: { error: "Izziv je že potekel." },
        };
      }

      if (challenge.status !== "accepted") {
        return {
          status: 409,
          body: { error: "Izziv še ni sprejet ali ni več aktiven." },
        };
      }

      const isChallenger = challenge.challengerId === userId;
      const existingGameId = isChallenger
        ? challenge.challengerGameId
        : challenge.opponentGameId;

      if (existingGameId) {
        return {
          status: 409,
          body: {
            error: "Svojo igro za ta izziv si že začel.",
            gameId: existingGameId,
          },
        };
      }

      const selectedQuestions = await tx
        .select({
          id: questions.id,
          categoryId: gameModes.id,
          prompt: questions.prompt,
          hint: questions.hint,
          answerType: questions.answerType,
          imageUrl: questions.imageUrl,
          imageAlt: questions.imageAlt,
        })
        .from(challengeQuestions)
        .innerJoin(
          questions,
          eq(challengeQuestions.questionId, questions.id),
        )
        .innerJoin(
          gameModes,
          eq(gameModes.category, questions.category),
        )
        .where(eq(challengeQuestions.challengeId, id))
        .orderBy(asc(challengeQuestions.position));

      if (selectedQuestions.length !== QUESTIONS_PER_CHALLENGE) {
        return {
          status: 409,
          body: {
            error: "Vprašanja za ta izziv niso več na voljo.",
          },
        };
      }

      // Vsak igralec dobi svojo sejo, vprašanja pa ostanejo enaka
      const [session] = await tx
        .insert(gameSessions)
        .values({
          gameMode: "daily",
          userId,
        })
        .returning({
          id: gameSessions.id,
        });

      await tx.insert(gameSessionQuestions).values(
        selectedQuestions.map((question, position) => ({
          gameId: session.id,
          questionId: question.id,
          position,
        })),
      );

      if (isChallenger) {
        await tx
          .update(challenges)
          .set({ challengerGameId: session.id })
          .where(eq(challenges.id, id));
      } else {
        await tx
          .update(challenges)
          .set({ opponentGameId: session.id })
          .where(eq(challenges.id, id));
      }

      return {
        status: 201,
        body: {
          challengeId: id,
          gameId: session.id,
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
            ...(question.imageUrl
              ? { imageUrl: question.imageUrl }
              : {}),
            ...(question.imageAlt
              ? { imageAlt: question.imageAlt }
              : {}),
          })),
        },
      };
    });

    return res.status(result.status).json(result.body);
  } catch (error) {
    return next(error);
  }
});

// GET /api/challenges/:id/result
challengesRouter.get("/:id/result", async (req, res, next) => {
  const userId = res.locals.userId as string;
  const { id } = req.params;

  if (!UUID_PATTERN.test(id)) {
    return res.status(400).json({
      error: "Neveljaven ID izziva.",
    });
  }

  try {
    const [challenge] = await db
      .select()
      .from(challenges)
      .where(eq(challenges.id, id))
      .limit(1);

    if (!challenge) {
      return res.status(404).json({
        error: "Izziv ne obstaja.",
      });
    }

    if (!isParticipant(challenge, userId)) {
      return res.status(403).json({
        error: "Do tega izziva nimaš dostopa.",
      });
    }

    const expired = await db.transaction((tx) =>
      expireChallenge(tx, challenge),
    );

    const [challenger] = await db
      .select({
        username: users.username,
      })
      .from(users)
      .where(eq(users.id, challenge.challengerId))
      .limit(1);

    const [opponent] = await db
      .select({
        username: users.username,
      })
      .from(users)
      .where(eq(users.id, challenge.opponentId))
      .limit(1);

    const challengerFinishedAt = challenge.challengerGameId
      ? (
          await db
            .select({ finishedAt: gameSessions.finishedAt })
            .from(gameSessions)
            .where(eq(gameSessions.id, challenge.challengerGameId))
            .limit(1)
        )[0]?.finishedAt ?? null
      : null;

    const opponentFinishedAt = challenge.opponentGameId
      ? (
          await db
            .select({ finishedAt: gameSessions.finishedAt })
            .from(gameSessions)
            .where(eq(gameSessions.id, challenge.opponentGameId))
            .limit(1)
        )[0]?.finishedAt ?? null
      : null;

    return res.json({
      id: challenge.id,
      status: expired ? "expired" : challenge.status,
      challenger: {
        username: challenger?.username ?? null,
        score: challenge.challengerScore,
        finished: challengerFinishedAt !== null,
      },
      opponent: {
        username: opponent?.username ?? null,
        score: challenge.opponentScore,
        finished: opponentFinishedAt !== null,
      },
      winnerId: challenge.winnerId,
      finishedAt: challenge.finishedAt,
    });
  } catch (error) {
    return next(error);
  }
});
