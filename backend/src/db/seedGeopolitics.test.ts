import { describe, expect, it } from "vitest";
import { seedQuestions } from "./seedQuestions.js";
import { seedGeopoliticsQuestions } from "./seedGeopolitics.js";

describe("geopolitics seed data", () => {
  it("adds all 30 country questions with valid map or text answer types", () => {
    const allIds = seedQuestions.map(({ id }) => id);

    expect(seedGeopoliticsQuestions).toHaveLength(30);
    expect(new Set(allIds).size).toBe(allIds.length);
    expect(
      seedGeopoliticsQuestions.every(
        (question) =>
          question.category === "geopolitics" &&
          typeof question.answer === "string" &&
          typeof question.country === "string" &&
          (question.answerType === "country" || question.answerType === "text"),
      ),
    ).toBe(true);
  });
});
