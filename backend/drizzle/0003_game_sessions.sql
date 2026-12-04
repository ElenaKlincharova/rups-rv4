CREATE TABLE "game_sessions" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "game_mode" varchar(30) NOT NULL,
  "started_at" timestamp with time zone NOT NULL DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "game_session_questions" (
  "game_id" uuid NOT NULL REFERENCES "game_sessions"("id") ON DELETE CASCADE,
  "question_id" integer NOT NULL REFERENCES "questions"("id") ON DELETE CASCADE,
  "position" integer NOT NULL,
  CONSTRAINT "game_session_questions_game_id_position_pk" PRIMARY KEY ("game_id", "position")
);
