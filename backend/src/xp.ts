import { eq, sql } from "drizzle-orm";
import { db } from "./db/index.js";
import { users } from "./db/schema.js";
import { checkAchievements } from "./achievements.js";
import { getDailyDateKey } from "./dailyChallenge.js";

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

const XP_PER_CORRECT_ANSWER = 10;
const XP_PER_PARTIAL_ANSWER = 5;
const XP_COMPLETION_BONUS = 5;
const XP_PER_LEVEL = 100;

export const awardGameXp = async (
  tx: Transaction,
  userId: string | null,
  correctAnswers: number,
  partialAnswers = 0,
) => {
  if (!userId) {
    return null;
  }

  const earnedXp =
    correctAnswers * XP_PER_CORRECT_ANSWER +
    partialAnswers * XP_PER_PARTIAL_ANSWER +
    XP_COMPLETION_BONUS;

  // XP posodobimo neposredno v bazi, raven pa izračunamo iz novega skupnega XP
  const [updatedUser] = await tx
    .update(users)
    .set({
      xp: sql`${users.xp} + ${earnedXp}`,
      level: sql`FLOOR((${users.xp} + ${earnedXp}) / ${XP_PER_LEVEL})::int + 1`,
    })
    .where(eq(users.id, userId))
    .returning({
      xp: users.xp,
      level: users.level,
    });

  if (!updatedUser) {
    throw new Error("Uporabnika za dodelitev XP ni mogoče najti.");
  }

  // Dosežke preverimo po posodobitvi XP in ravni
  const unlockedAchievements = await checkAchievements(
    tx,
    userId,
    updatedUser.level,
    getDailyDateKey(),
  );

  return {
    earnedXp,
    totalXp: updatedUser.xp,
    level: updatedUser.level,
    unlockedAchievements,
  };
};
