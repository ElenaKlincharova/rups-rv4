-- Tabele game_sessions, game_answers in game_session_questions že obstajajo (ročne migracije 0003-0007).
-- Drizzle jih je predlagal znova, ker snapshot ni bil posodobljen, zato so tukaj samo novi stolpci.
ALTER TABLE "country_guess_games" ADD COLUMN "correct_count" integer;--> statement-breakpoint
ALTER TABLE "country_guess_games" ADD COLUMN "duration_ms" integer;--> statement-breakpoint
-- Rezultat za igre, ki so bile končane pred to migracijo
UPDATE "country_guess_games" AS g
SET
  "correct_count" = (
    SELECT count(*) FROM "country_guess_rounds" AS r
    WHERE r."game_id" = g."id" AND r."status" = 'correct'
  ),
  "duration_ms" = (extract(epoch FROM g."finished_at" - g."started_at") * 1000)::integer - g."paused_ms"
WHERE g."finished_at" IS NOT NULL;