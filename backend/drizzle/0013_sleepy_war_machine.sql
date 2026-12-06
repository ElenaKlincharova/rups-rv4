ALTER TABLE "game_answers" ALTER COLUMN "answer_lng" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "game_answers" ALTER COLUMN "answer_lat" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "game_answers" ALTER COLUMN "distance_km" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "game_answers" ADD COLUMN "answer_text" text;--> statement-breakpoint
ALTER TABLE "game_session_questions" ADD COLUMN "wrong_guesses" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "game_session_questions" ADD COLUMN "last_answer" text;--> statement-breakpoint
ALTER TABLE "questions" ADD COLUMN "aliases" text[] DEFAULT '{}'::text[] NOT NULL;