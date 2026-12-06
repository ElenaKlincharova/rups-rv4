import { describe, expect, it } from "vitest";
import { getDailyDateKey, selectDailyQuestions } from "./dailyChallenge.js";

const candidates = Array.from({ length: 30 }, (_, index) => ({
  id: index + 1,
  category: `category-${Math.floor(index / 3) + 1}`,
}));

describe("daily challenge", () => {
  it("izbere deset vprašanj iz desetih različnih kategorij", () => {
    const result = selectDailyQuestions(candidates, "2026-12-06");

    expect(result).toHaveLength(10);
    expect(new Set(result.map((question) => question.category)).size).toBe(10);
  });

  it("za isti datum vedno izbere ista vprašanja v istem vrstnem redu", () => {
    const first = selectDailyQuestions(candidates, "2026-12-06");
    const second = selectDailyQuestions(candidates, "2026-12-06");

    expect(first.map((question) => question.id)).toEqual(
      second.map((question) => question.id),
    );
  });

  it("vrne drugačen izbor za drug datum", () => {
    const first = selectDailyQuestions(candidates, "2026-12-06");
    const second = selectDailyQuestions(candidates, "2026-12-07");

    expect(first.map((question) => question.id)).not.toEqual(
      second.map((question) => question.id),
    );
  });

  it("ne izbere vprašanj, če ni dovolj različnih kategorij", () => {
    expect(() =>
      selectDailyQuestions(candidates.slice(0, 9), "2026-12-06"),
    ).toThrow(RangeError);
  });

  it("datum določi po časovnem pasu Europe/Ljubljana", () => {
    const date = new Date("2026-12-05T23:30:00.000Z");

    expect(getDailyDateKey(date)).toBe("2026-12-06");
  });
});
