import { describe, expect, it } from "vitest";
import { seedQuestions } from "./seedQuestions.js";
import { seedRiverQuestions } from "./seedRivers.js";

describe("river seed data", () => {
  it("adds all 15 river questions with validated geometry and unique IDs", () => {
    const allIds = seedQuestions.map(({ id }) => id);

    expect(seedRiverQuestions).toHaveLength(15);
    expect(new Set(allIds).size).toBe(allIds.length);
    expect(
      seedRiverQuestions.every(
        (question) =>
          question.category === "rivers" &&
          question.answerType === "point" &&
          question.shape?.type === "river" &&
          question.shape.coordinates.length >= 2 &&
          Boolean(question.shape.countries?.length) &&
          typeof question.answer === "string",
      ),
    ).toBe(true);
  });

  it("includes Sudan among the accepted countries for the Nile", () => {
    const nile = seedRiverQuestions.find(({ answer }) => answer === "Nil");

    expect(nile?.shape?.countries).toContain("Sudan");
  });
});
