CREATE TYPE "public"."continent" AS ENUM('europe', 'asia', 'africa', 'north-america', 'south-america', 'oceania');
ALTER TABLE "questions" ADD COLUMN "continent" "continent";
UPDATE "questions" SET "continent" = 'europe' WHERE "continent" IS NULL;
ALTER TABLE "questions" ALTER COLUMN "continent" SET NOT NULL;