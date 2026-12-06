import { describe, expect, it } from "vitest";
import { seedQuestions } from "./seedQuestions.js";
import { seedMountainQuestions } from "./seedMountains.js";

describe("mountain seed data", () => {
  it("adds all 15 mountain questions with valid geometry and unique IDs", () => {
    const allIds = seedQuestions.map(({ id }) => id);

    expect(seedMountainQuestions).toHaveLength(15);
    expect(new Set(allIds).size).toBe(allIds.length);
    expect(
      seedMountainQuestions.every(
        (question) =>
          question.category === "mountains" &&
          question.answerType === "point" &&
          question.shape?.type === "mountain" &&
          question.shape.coordinates.length >= 1 &&
          typeof question.answer === "string",
      ),
    ).toBe(true);
  });

  it("accepts clicks across the Himalayan range countries but leaves peaks point-scored", () => {
    const himalaya = seedMountainQuestions.find(({ answer }) => answer === "Himalaja");
    const everest = seedMountainQuestions.find(({ answer }) => answer === "Everest");

    expect(himalaya?.shape?.countries).toContain("Nepal");
    expect(everest?.shape?.countries).toBeUndefined();
  });
});
