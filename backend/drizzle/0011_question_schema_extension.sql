CREATE TYPE "public"."answer_type" AS ENUM('point', 'country', 'text', 'image');
ALTER TYPE "public"."question_category" ADD VALUE 'historical_landmarks';
ALTER TYPE "public"."question_category" ADD VALUE 'image_recognition';
ALTER TYPE "public"."question_category" ADD VALUE 'geopolitics';
ALTER TYPE "public"."question_category" ADD VALUE 'mountains';
ALTER TABLE "questions" ADD COLUMN "answer_type" "answer_type";
UPDATE "questions" SET "answer_type" = CASE
  WHEN "answer" IS NOT NULL THEN 'text'::"answer_type"
  WHEN "country" IS NOT NULL THEN 'country'::"answer_type"
  ELSE 'point'::"answer_type"
END
WHERE "answer_type" IS NULL;
ALTER TABLE "questions" ALTER COLUMN "answer_type" SET NOT NULL;
ALTER TABLE "questions" ADD COLUMN "difficulty" smallint DEFAULT 1 NOT NULL;
ALTER TABLE "questions" ADD COLUMN "image_url" text;
ALTER TABLE "questions" ADD CONSTRAINT "questions_difficulty_check" CHECK ("questions"."difficulty" between 1 and 3);