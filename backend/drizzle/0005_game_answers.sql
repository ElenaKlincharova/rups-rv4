CREATE TABLE "game_answers" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "game_id" uuid NOT NULL REFERENCES "game_sessions"("id") ON DELETE CASCADE,
  "question_id" integer NOT NULL REFERENCES "questions"("id") ON DELETE CASCADE,
  "answer_lng" double precision NOT NULL,
  "answer_lat" double precision NOT NULL,
  "distance_km" double precision NOT NULL,
  "correctness" varchar(20) NOT NULL,
  "points" integer NOT NULL,
  "answered_at" timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT "game_answers_game_id_question_id_unique" UNIQUE ("game_id", "question_id")
);
