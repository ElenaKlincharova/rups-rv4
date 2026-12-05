ALTER TABLE "game_sessions"
ADD COLUMN "user_id" uuid
REFERENCES "users"("id")
ON DELETE SET NULL;