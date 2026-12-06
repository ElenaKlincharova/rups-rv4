CREATE TYPE "public"."challenge_status" AS ENUM('pending', 'accepted', 'declined', 'finished', 'expired');--> statement-breakpoint
CREATE TABLE "challenge_questions" (
	"challenge_id" uuid NOT NULL,
	"position" integer NOT NULL,
	"question_id" integer NOT NULL,
	CONSTRAINT "challenge_questions_challenge_id_position_pk" PRIMARY KEY("challenge_id","position")
);
--> statement-breakpoint
CREATE TABLE "challenges" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"challenger_id" uuid NOT NULL,
	"opponent_id" uuid NOT NULL,
	"status" "challenge_status" DEFAULT 'pending' NOT NULL,
	"challenger_game_id" uuid,
	"opponent_game_id" uuid,
	"challenger_score" integer,
	"opponent_score" integer,
	"winner_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"responded_at" timestamp with time zone,
	"finished_at" timestamp with time zone,
	"expires_at" timestamp with time zone DEFAULT now() + interval '3 days' NOT NULL,
	CONSTRAINT "challenges_challenger_game_id_unique" UNIQUE("challenger_game_id"),
	CONSTRAINT "challenges_opponent_game_id_unique" UNIQUE("opponent_game_id"),
	CONSTRAINT "challenges_not_self_check" CHECK ("challenges"."challenger_id" <> "challenges"."opponent_id"),
	CONSTRAINT "challenges_winner_check" CHECK ("challenges"."winner_id" is null or "challenges"."winner_id" = "challenges"."challenger_id" or "challenges"."winner_id" = "challenges"."opponent_id"),
	CONSTRAINT "challenges_challenger_score_check" CHECK ("challenges"."challenger_score" >= 0),
	CONSTRAINT "challenges_opponent_score_check" CHECK ("challenges"."opponent_score" >= 0)
);
--> statement-breakpoint
ALTER TABLE "challenge_questions" ADD CONSTRAINT "challenge_questions_challenge_id_challenges_id_fk" FOREIGN KEY ("challenge_id") REFERENCES "public"."challenges"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "challenge_questions" ADD CONSTRAINT "challenge_questions_question_id_questions_id_fk" FOREIGN KEY ("question_id") REFERENCES "public"."questions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "challenges" ADD CONSTRAINT "challenges_challenger_id_users_id_fk" FOREIGN KEY ("challenger_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "challenges" ADD CONSTRAINT "challenges_opponent_id_users_id_fk" FOREIGN KEY ("opponent_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "challenges" ADD CONSTRAINT "challenges_challenger_game_id_game_sessions_id_fk" FOREIGN KEY ("challenger_game_id") REFERENCES "public"."game_sessions"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "challenges" ADD CONSTRAINT "challenges_opponent_game_id_game_sessions_id_fk" FOREIGN KEY ("opponent_game_id") REFERENCES "public"."game_sessions"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "challenges" ADD CONSTRAINT "challenges_winner_id_users_id_fk" FOREIGN KEY ("winner_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "challenge_questions_challenge_question_idx" ON "challenge_questions" USING btree ("challenge_id","question_id");--> statement-breakpoint
CREATE INDEX "challenges_challenger_status_idx" ON "challenges" USING btree ("challenger_id","status");--> statement-breakpoint
CREATE INDEX "challenges_opponent_status_idx" ON "challenges" USING btree ("opponent_id","status");