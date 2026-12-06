import { notInArray, sql } from "drizzle-orm";
import { db, pool } from "./index.js";
import { achievements, gameModes, guessCountries, questions } from "./schema.js";
import { seedGameModes } from "./seedGameModes.js";
import { seedGuessCountries } from "./seedGuessCountries.js";
import { seedQuestions } from "./seedQuestions.js";
import { seedAchievements } from "./seedAchievements.js";

// Ob ponovnem zagonu obstoječa vprašanja posodobi in odstrani tista, ki jih ni več v seznamu
try {
  await db.transaction(async (tx) => {
    await tx.delete(questions).where(
      notInArray(
        questions.id,
        seedQuestions.map(({ id }) => id),
      ),
    );
    await tx
      .insert(questions)
      .values(seedQuestions)
      .onConflictDoUpdate({
        target: questions.id,
        set: {
          category: sql`excluded.category`,
          prompt: sql`excluded.prompt`,
          hint: sql`excluded.hint`,
          fact: sql`excluded.fact`,
          answer: sql`excluded.answer`,
          aliases: sql`excluded.aliases`,
          lng: sql`excluded.lng`,
          lat: sql`excluded.lat`,
          country: sql`excluded.country`,
          continent: sql`excluded.continent`,
          answerType: sql`excluded.answer_type`,
          shape: sql`excluded.shape`,
          difficulty: sql`excluded.difficulty`,
          imageUrl: sql`excluded.image_url`,
          imageAlt: sql`excluded.image_alt`,
        },
      });

    await tx.delete(guessCountries).where(
      notInArray(
        guessCountries.id,
        seedGuessCountries.map(({ id }) => id),
      ),
    );
    await tx
      .insert(guessCountries)
      .values(seedGuessCountries)
      .onConflictDoUpdate({
        target: guessCountries.id,
        set: {
          name: sql`excluded.name`,
          mapCountries: sql`excluded.map_countries`,
          aliases: sql`excluded.aliases`,
        },
      });
        
    await tx.delete(gameModes).where(
      notInArray(
        gameModes.id,
        seedGameModes.map(({ id }) => id),
      ),
    );
    await tx
      .insert(gameModes)
      .values(seedGameModes)
      .onConflictDoUpdate({
        target: gameModes.id,
        set: {
          slug: sql`excluded.slug`,
          kind: sql`excluded.kind`,
          category: sql`excluded.category`,
          sortOrder: sql`excluded.sort_order`,
          active: sql`excluded.active`,
        },
      });
      
    await tx.delete(achievements).where(
      notInArray(
        achievements.id,
        seedAchievements.map(({ id }) => id),
      ),
    );
    await tx
      .insert(achievements)
      .values(seedAchievements)
      .onConflictDoUpdate({
        target: achievements.id,
        set: {
          name: sql`excluded.name`,
          description: sql`excluded.description`,
          icon: sql`excluded.icon`,
          target: sql`excluded.target`,
          sortOrder: sql`excluded.sort_order`,
        },
      });
  });

  const count = await db.$count(questions);  
  const countryCount = await db.$count(guessCountries);
  const modeCount = await db.$count(gameModes);
  const achievementCount = await db.$count(achievements);
  console.log(`Seed uspešen, vprašanj v bazi: ${count}, držav za ugibanje: ${countryCount}, načinov igre: ${modeCount}, značk: ${achievementCount}`);
} catch (error) {
  console.error("Seed ni uspel:", error instanceof Error ? error.message : error);
  console.error("Ali baza teče (docker compose up -d db) in ali so migracije izvedene (npm run db:migrate)?");
  process.exitCode = 1;
} finally {
  await pool.end();
}
