ALTER TABLE "country_guess_games" ADD COLUMN "user_id" uuid;--> statement-breakpoint
ALTER TABLE "country_guess_games" ADD CONSTRAINT "country_guess_games_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
