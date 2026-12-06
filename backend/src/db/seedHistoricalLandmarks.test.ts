import { describe, expect, it } from "vitest";
import { seedQuestions } from "./seedQuestions.js";
import { seedHistoricalLandmarkQuestions } from "./seedHistoricalLandmarks.js";

describe("historical landmark seed data", () => {
  it("adds all 30 valid landmark questions without colliding with existing IDs", () => {
    const allIds = seedQuestions.map(({ id }) => id);

    expect(seedHistoricalLandmarkQuestions).toHaveLength(30);
    expect(new Set(allIds).size).toBe(allIds.length);
    expect(
      seedHistoricalLandmarkQuestions.every(
        (question) =>
          question.category === "historical_landmarks" &&
          typeof question.answer === "string" &&
          Number.isFinite(question.lng) &&
          Number.isFinite(question.lat),
      ),
    ).toBe(true);
  });
});
