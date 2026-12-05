CREATE INDEX IF NOT EXISTS "game_sessions_finished_at_idx"
ON "game_sessions" ("finished_at");

CREATE INDEX IF NOT EXISTS "country_guess_games_finished_at_idx"
ON "country_guess_games" ("finished_at");