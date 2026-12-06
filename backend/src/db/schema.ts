import { sql } from "drizzle-orm";
import { doublePrecision, integer, jsonb, pgEnum, pgTable, primaryKey, text, timestamp, uniqueIndex, uuid, varchar, index, check, smallint, boolean, date } from "drizzle-orm/pg-core";

export const users = pgTable(
  "users",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    email: varchar("email", { length: 255 }).notNull(),
    username: varchar("username", { length: 50 }).notNull(),
    // Nikoli gesla, samo hash (bcrypt ali argon2), ki ga naredi API ob registraciji
    passwordHash: text("password_hash").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
    xp: integer("xp").notNull().default(0),
    level: integer("level").notNull().default(1),
  },
  // Unikatnost ne loči velikih in malih črk, da Luka@... in luka@... nista dva računa
  (t) => [
    uniqueIndex("users_email_lower_idx").on(sql`lower(${t.email})`),
    uniqueIndex("users_username_lower_idx").on(sql`lower(${t.username})`),
    check("users_xp_check", sql`${t.xp} >= 0`),
    check("users_level_check", sql`${t.level} >= 1`),
  ],
);

export const questionCategory = pgEnum("question_category", [
  "capitals",
  "countries",
  "cities",
  "landforms",
  "seas",
  "islands",
  "lakes",
  "rivers",
  "basins",
  "guess_country",
  "historical_landmarks",
  "image_recognition",
  "geopolitics",
  "mountains",
]);

// Kako igralec odgovori: klik na točko, klik na državo, vpis besedila ali prepoznavanje slike
export const answerType = pgEnum("answer_type", ["point", "country", "text", "image"]);

export const continent = pgEnum("continent", [
  "europe",
  "asia",
  "africa",
  "north-america",
  "south-america",
  "oceania",
]);

export type QuestionShape = {
  type: "river" | "mountain";
  coordinates: [number, number][];
  toleranceKm: number;
  countries?: string[];
};

export const questions = pgTable("questions", {
  // Brez samodejnega štetja, ker seed določi stalne številke vprašanj
  id: integer("id").primaryKey(),
  category: questionCategory("category").notNull(),
  prompt: text("prompt").notNull(),
  hint: text("hint").notNull(),
  fact: text("fact").notNull(),
  // Besedilni odgovor, samo pri vprašanjih iz kategorije guess_country
  answer: text("answer"),
  aliases: text("aliases").array().notNull().default(sql`'{}'::text[]`),
  // Pravilni odgovor, ki ga API razkrije šele po oddanem odgovoru
  lng: doublePrecision("lng").notNull(),
  lat: doublePrecision("lat").notNull(),
  // Ime v europe.geo.json, nastavljeno samo, ko je odgovor država
  country: text("country"),
  continent: continent("continent").notNull(),
  answerType: answerType("answer_type").notNull(),
  shape: jsonb("shape").$type<QuestionShape>(),
  difficulty: smallint("difficulty").notNull().default(1), // Težavnost od 1 (lahko) do 3 (težko)
  imageUrl: text("image_url"), // Pot do slike, samo pri vprašanjih s sliko
  imageAlt: text("image_alt"),
}, (t) => [
  check("questions_difficulty_check", sql`${t.difficulty} between 1 and 3`),
]);


export const gameModeKind = pgEnum("game_mode_kind", ["map", "country_guess", "mixed"]);

export const gameModes = pgTable("game_modes", {
  id: integer("id").primaryKey(),
  slug: varchar("slug", { length: 50 }).notNull().unique(),
  kind: gameModeKind("kind").notNull(),
  category: questionCategory("category"),
  sortOrder: integer("sort_order").notNull(),
  active: boolean("active").notNull().default(true),
});

// Ena seja predstavlja eno začeto igro. Vprašanja so shranjena ločeno,
// da lahko strežnik preveri, ali odgovor pripada tej igri
export const gameSessions = pgTable("game_sessions", {
  id: uuid("id").primaryKey().defaultRandom(),
  gameMode: varchar("game_mode", { length: 30 }).notNull(),
  userId: uuid("user_id").references(() => users.id, {
    onDelete: "set null",
  }),
  startedAt: timestamp("started_at", { withTimezone: true }).notNull().defaultNow(),
  finishedAt: timestamp("finished_at", {
    withTimezone: true,
  }),
  totalPoints: integer("total_points").notNull().default(0),
  correctAnswers: integer("correct_answers").notNull().default(0),
}, (table) => [
  index("game_sessions_finished_at_idx").on(table.finishedAt),
]);

export const gameSessionQuestions = pgTable(
  "game_session_questions",
  {
    gameId: uuid("game_id")
      .notNull()
      .references(() => gameSessions.id, { onDelete: "cascade" }),
    questionId: integer("question_id")
      .notNull()
      .references(() => questions.id, { onDelete: "cascade" }),
    position: integer("position").notNull(),
    wrongGuesses: integer("wrong_guesses").notNull().default(0),
    lastAnswer: text("last_answer"),
  },
  (t) => [primaryKey({ columns: [t.gameId, t.position] })],
);

// En odgovor na posamezno vprašanje se lahko shrani samo enkrat v isti seji
export const gameAnswers = pgTable(
  "game_answers",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    gameId: uuid("game_id")
      .notNull()
      .references(() => gameSessions.id, { onDelete: "cascade" }),
    questionId: integer("question_id")
      .notNull()
      .references(() => questions.id, { onDelete: "cascade" }),
    answerLng: doublePrecision("answer_lng"),
    answerLat: doublePrecision("answer_lat"),
    distanceKm: doublePrecision("distance_km"),
    answerText: text("answer_text"),
    correctness: varchar("correctness", { length: 20 }).notNull(),
    points: integer("points").notNull(),
    answeredAt: timestamp("answered_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("game_answers_game_id_question_id_idx").on(t.gameId, t.questionId),
  ],
);

export const guessCountries = pgTable("guess_countries", {
  // Brez samodejnega štetja, ker seed določi stalne številke držav
  id: integer("id").primaryKey(),
  name: text("name").notNull(),
  // Imena v europe.geo.json, nekatere države so tam razdeljene na več delov
  mapCountries: text("map_countries").array().notNull(),
  // Druga sprejeta imena poleg name
  aliases: text("aliases").array().notNull().default(sql`'{}'::text[]`),
});

export const countryGuessGames = pgTable("country_guess_games", {
  id: uuid("id").primaryKey().defaultRandom(),
  startedAt: timestamp("started_at", { withTimezone: true }).notNull().defaultNow(),
  // Nastavljen, dokler je igra začasno ustavljena
  pausedAt: timestamp("paused_at", { withTimezone: true }),
  // Skupen čas prejšnjih pavz, ki se ne šteje v čas igre
  pausedMs: integer("paused_ms").notNull().default(0),
  finishedAt: timestamp("finished_at", { withTimezone: true }),
  userId: uuid("user_id").references(() => users.id, {
    onDelete: "set null",
  }),
 correctCount: integer("correct_count"),  // Rezultat, shranjen ob koncu igre; prazno, dokler igra teče
  durationMs: integer("duration_ms"),   // Čas igre brez pavz
},(table) => [
  index("country_guess_games_finished_at_idx").on(table.finishedAt),
]);

export const countryGuessRoundStatus = pgEnum("country_guess_round_status", ["pending", "correct", "skipped"]);

export const countryGuessRounds = pgTable(
  "country_guess_rounds",
  {
    gameId: uuid("game_id")
      .notNull()
      .references(() => countryGuessGames.id, { onDelete: "cascade" }),
    position: integer("position").notNull(),
    countryId: integer("country_id")
      .notNull()
      .references(() => guessCountries.id, { onDelete: "cascade" }),
    status: countryGuessRoundStatus("status").notNull().default("pending"),
    // Pravilen ali zadnji napačen odgovor igralca
    lastAnswer: text("last_answer"),
  },
  (t) => [primaryKey({ columns: [t.gameId, t.position] })],
);

export const dailyChallenges = pgTable("daily_challenges", {
  challengeDate: date("challenge_date", { mode: "string" }).primaryKey(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const dailyChallengeQuestions = pgTable(
  "daily_challenge_questions",
  {
    challengeDate: date("challenge_date", { mode: "string" })
      .notNull()
      .references(() => dailyChallenges.challengeDate, { onDelete: "cascade" }),
    position: integer("position").notNull(),
    questionId: integer("question_id")
      .notNull()
      .references(() => questions.id, { onDelete: "cascade" }),
  },
  (t) => [
    primaryKey({ columns: [t.challengeDate, t.position] }),
    uniqueIndex("daily_challenge_questions_date_question_idx").on(t.challengeDate, t.questionId),
  ],
);

export const dailyChallengeAttempts = pgTable(
  "daily_challenge_attempts",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    challengeDate: date("challenge_date", { mode: "string" })
      .notNull()
      .references(() => dailyChallenges.challengeDate, { onDelete: "cascade" }),
    gameId: uuid("game_id")
      .notNull()
      .unique()
      .references(() => gameSessions.id, { onDelete: "cascade" }),
    score: integer("score"),
    correctAnswers: integer("correct_answers"),
    startedAt: timestamp("started_at", { withTimezone: true }).notNull().defaultNow(),
    finishedAt: timestamp("finished_at", { withTimezone: true }),
  },
  (t) => [
    primaryKey({ columns: [t.userId, t.challengeDate] }),
    index("daily_challenge_attempts_date_score_idx").on(t.challengeDate, t.score),
  ],
);

export const achievements = pgTable("achievements", {
  id: varchar("id", { length: 50 }).primaryKey(),
  name: text("name").notNull(),
  description: text("description").notNull(),
  icon: varchar("icon", { length: 30 }).notNull(),
  target: integer("target"),
  sortOrder: integer("sort_order").notNull(),
});

export const userAchievements = pgTable(
  "user_achievements",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    achievementId: varchar("achievement_id", { length: 50 })
      .notNull()
      .references(() => achievements.id, { onDelete: "cascade" }),
    unlockedAt: timestamp("unlocked_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.achievementId] })],
);

export const challengeStatus = pgEnum("challenge_status", [
  "pending",
  "accepted",
  "declined",
  "finished",
  "expired",
]);

export const challenges = pgTable(
  "challenges",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    challengerId: uuid("challenger_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    opponentId: uuid("opponent_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    status: challengeStatus("status").notNull().default("pending"),
    challengerGameId: uuid("challenger_game_id")
      .unique()
      .references(() => gameSessions.id, { onDelete: "set null" }),
    opponentGameId: uuid("opponent_game_id")
      .unique()
      .references(() => gameSessions.id, { onDelete: "set null" }),
    challengerScore: integer("challenger_score"),
    opponentScore: integer("opponent_score"),
    winnerId: uuid("winner_id").references(() => users.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    respondedAt: timestamp("responded_at", { withTimezone: true }),
    finishedAt: timestamp("finished_at", { withTimezone: true }),
    expiresAt: timestamp("expires_at", { withTimezone: true })
      .notNull()
      .default(sql`now() + interval '3 days'`),
  },
  (t) => [
    check("challenges_not_self_check", sql`${t.challengerId} <> ${t.opponentId}`),
    check(
      "challenges_winner_check",
      sql`${t.winnerId} is null or ${t.winnerId} = ${t.challengerId} or ${t.winnerId} = ${t.opponentId}`,
    ),
    check("challenges_challenger_score_check", sql`${t.challengerScore} >= 0`),
    check("challenges_opponent_score_check", sql`${t.opponentScore} >= 0`),
    index("challenges_challenger_status_idx").on(t.challengerId, t.status),
    index("challenges_opponent_status_idx").on(t.opponentId, t.status),
  ],
);

export const challengeQuestions = pgTable(
  "challenge_questions",
  {
    challengeId: uuid("challenge_id")
      .notNull()
      .references(() => challenges.id, { onDelete: "cascade" }),
    position: integer("position").notNull(),
    questionId: integer("question_id")
      .notNull()
      .references(() => questions.id, { onDelete: "cascade" }),
  },
  (t) => [
    primaryKey({ columns: [t.challengeId, t.position] }),
    uniqueIndex("challenge_questions_challenge_question_idx").on(t.challengeId, t.questionId),
  ],
);

export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;
export type Question = typeof questions.$inferSelect;
export type NewQuestion = typeof questions.$inferInsert;
export type NewGuessCountry = typeof guessCountries.$inferInsert;
export type NewGameMode = typeof gameModes.$inferInsert;
export type DailyChallengeAttempt = typeof dailyChallengeAttempts.$inferSelect;
export type NewAchievement = typeof achievements.$inferInsert;
export type Challenge = typeof challenges.$inferSelect;