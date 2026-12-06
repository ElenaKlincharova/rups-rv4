import { describe, expect, it } from "vitest";
import { seedQuestions } from "./seedQuestions.js";
import { seedImageRecognitionQuestions } from "./seedImageRecognition.js";

describe("image recognition seed data", () => {
  it("adds all 29 image questions with accessible local assets and unique IDs", () => {
    const allIds = seedQuestions.map(({ id }) => id);

    expect(seedImageRecognitionQuestions).toHaveLength(29);
    expect(new Set(allIds).size).toBe(allIds.length);
    expect(
      seedImageRecognitionQuestions.every(
        (question) =>
          question.category === "image_recognition" &&
          typeof question.imageUrl === "string" &&
          typeof question.imageAlt === "string" &&
          question.imageAlt.length > 0 &&
          typeof question.answer === "string",
      ),
    ).toBe(true);
    expect(
      seedImageRecognitionQuestions.filter(({ answerType }) => answerType === "point"),
    ).toHaveLength(15);
    expect(
      seedImageRecognitionQuestions.filter(({ answerType }) => answerType === "country"),
    ).toHaveLength(8);
    expect(
      seedImageRecognitionQuestions.filter(({ answerType }) => answerType === "text"),
    ).toHaveLength(6);
  });
});
