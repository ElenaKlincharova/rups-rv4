ALTER TABLE "game_sessions"
ADD COLUMN "finished_at" timestamp with time zone,
ADD COLUMN "total_points" integer NOT NULL DEFAULT 0,
ADD COLUMN "correct_answers" integer NOT NULL DEFAULT 0;