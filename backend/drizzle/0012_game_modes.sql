CREATE TYPE "public"."game_mode_kind" AS ENUM('map', 'country_guess', 'mixed');--> statement-breakpoint
CREATE TABLE "game_modes" (
	"id" integer PRIMARY KEY NOT NULL,
	"slug" varchar(50) NOT NULL,
	"kind" "game_mode_kind" NOT NULL,
	"category" "question_category",
	"sort_order" integer NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	CONSTRAINT "game_modes_slug_unique" UNIQUE("slug")
);
