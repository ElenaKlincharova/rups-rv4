import { describe, expect, it } from "vitest";
import { accuracyOf, GOOD_ACCURACY, MIN_QUESTIONS, pickWeakAreas } from "./areasToImprove.js";

describe("accuracyOf", () => {
  it("računa delež doseženih točk od največjih možnih", () => {
    expect(accuracyOf(6500, 10)).toBe(65);
    expect(accuracyOf(2000, 3)).toBe(66.7);
  });

  it("vrne 0 brez vprašanj", () => {
    expect(accuracyOf(0, 0)).toBe(0);
  });
});

describe("pickWeakAreas", () => {
  it("razvrsti od najnižje uspešnosti in upošteva omejitev", () => {
    const result = pickWeakAreas(
      [
        { id: "seas", questions: 10, earnedPoints: 7000 },
        { id: "lakes", questions: 10, earnedPoints: 4000 },
        { id: "rivers", questions: 20, earnedPoints: 11000 },
        { id: "islands", questions: 10, earnedPoints: 8000 },
      ],
      3,
    );

    expect(result).toEqual([
      { id: "lakes", accuracy: 40, questions: 10 },
      { id: "rivers", accuracy: 55, questions: 20 },
      { id: "seas", accuracy: 70, questions: 10 },
    ]);
  });

  it("izpusti področja s premalo vprašanji", () => {
    const result = pickWeakAreas([{ id: "basins", questions: MIN_QUESTIONS - 1, earnedPoints: 0 }], 3);
    expect(result).toEqual([]);
  });

  it("izpusti področja, ki gredo igralcu že dobro", () => {
    const result = pickWeakAreas(
      [
        { id: "europe", questions: 10, earnedPoints: GOOD_ACCURACY * 100 },
        { id: "asia", questions: 10, earnedPoints: (GOOD_ACCURACY - 1) * 100 },
      ],
      3,
    );
    expect(result.map((area) => area.id)).toEqual(["asia"]);
  });

  it("pri enaki uspešnosti da prednost področju z več vprašanji", () => {
    const result = pickWeakAreas(
      [
        { id: "africa", questions: 10, earnedPoints: 5000 },
        { id: "oceania", questions: 30, earnedPoints: 15000 },
      ],
      2,
    );
    expect(result.map((area) => area.id)).toEqual(["oceania", "africa"]);
  });
});