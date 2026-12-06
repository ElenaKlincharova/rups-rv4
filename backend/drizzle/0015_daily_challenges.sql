CREATE TABLE "daily_challenge_attempts" (
	"user_id" uuid NOT NULL,
	"challenge_date" date NOT NULL,
	"game_id" uuid NOT NULL,
	"score" integer,
	"correct_answers" integer,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"finished_at" timestamp with time zone,
	CONSTRAINT "daily_challenge_attempts_user_id_challenge_date_pk" PRIMARY KEY("user_id","challenge_date"),
	CONSTRAINT "daily_challenge_attempts_game_id_unique" UNIQUE("game_id")
);
--> statement-breakpoint
CREATE TABLE "daily_challenge_questions" (
	"challenge_date" date NOT NULL,
	"position" integer NOT NULL,
	"question_id" integer NOT NULL,
	CONSTRAINT "daily_challenge_questions_challenge_date_position_pk" PRIMARY KEY("challenge_date","position")
);
--> statement-breakpoint
CREATE TABLE "daily_challenges" (
	"challenge_date" date PRIMARY KEY NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "daily_challenge_attempts" ADD CONSTRAINT "daily_challenge_attempts_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "daily_challenge_attempts" ADD CONSTRAINT "daily_challenge_attempts_challenge_date_daily_challenges_challenge_date_fk" FOREIGN KEY ("challenge_date") REFERENCES "public"."daily_challenges"("challenge_date") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "daily_challenge_attempts" ADD CONSTRAINT "daily_challenge_attempts_game_id_game_sessions_id_fk" FOREIGN KEY ("game_id") REFERENCES "public"."game_sessions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "daily_challenge_questions" ADD CONSTRAINT "daily_challenge_questions_challenge_date_daily_challenges_challenge_date_fk" FOREIGN KEY ("challenge_date") REFERENCES "public"."daily_challenges"("challenge_date") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "daily_challenge_questions" ADD CONSTRAINT "daily_challenge_questions_question_id_questions_id_fk" FOREIGN KEY ("question_id") REFERENCES "public"."questions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "daily_challenge_attempts_date_score_idx" ON "daily_challenge_attempts" USING btree ("challenge_date","score");--> statement-breakpoint
CREATE UNIQUE INDEX "daily_challenge_questions_date_question_idx" ON "daily_challenge_questions" USING btree ("challenge_date","question_id");