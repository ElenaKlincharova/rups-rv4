import { describe, expect, it } from "vitest";
import { formatScoreHistory } from "./scoreHistoryUtils.js";

describe("formatScoreHistory", () => {
  it("združi rezultate map iger in Guess the Country po istem dnevu", () => {
    const result = formatScoreHistory(
      "day",
      [
        {
          period: "2026-12-05",
          gamesPlayed: 2,
          totalPoints: 8000,
          correctAnswers: 15,
          totalQuestions: 20,
        },
      ],
      [
        {
          period: "2026-12-05",
          gamesPlayed: 1,
          correctAnswers: 7,
          totalQuestions: 10,
        },
      ],
    );

    expect(result).toEqual({
      groupBy: "day",
      results: [
        {
          period: "2026-12-05",
          map: {
            gamesPlayed: 2,
            totalPoints: 8000,
            possiblePoints: 20000,
            correctAnswers: 15,
            totalQuestions: 20,
            accuracy: 75,
          },
          countryGuess: {
            gamesPlayed: 1,
            correctAnswers: 7,
            totalQuestions: 10,
            accuracy: 70,
          },
        },
      ],
    });
  });

  it("vrne nič točk za neodgovorjena vprašanja, ki so vključena v skupno število", () => {
    const result = formatScoreHistory(
      "day",
      [
        {
          period: "2026-12-05",
          gamesPlayed: 1,
          totalPoints: 1000,
          correctAnswers: 1,
          totalQuestions: 10,
        },
      ],
      [],
    );

    expect(result.results[0].map.possiblePoints).toBe(10000);
    expect(result.results[0].map.totalPoints).toBe(1000);
    expect(result.results[0].map.accuracy).toBe(10);
  });

  it("pravilno združi tedenske rezultate", () => {
    const result = formatScoreHistory(
      "week",
      [
        {
          period: "2026-11-30",
          gamesPlayed: 3,
          totalPoints: 12000,
          correctAnswers: 20,
          totalQuestions: 30,
        },
      ],
      [],
    );

    expect(result.groupBy).toBe("week");
    expect(result.results).toHaveLength(1);
    expect(result.results[0].period).toBe("2026-11-30");
    expect(result.results[0].map.gamesPlayed).toBe(3);
  });

  it("razvrsti obdobja od najstarejšega do najnovejšega", () => {
    const result = formatScoreHistory(
      "day",
      [
        {
          period: "2026-12-05",
          gamesPlayed: 1,
          totalPoints: 1000,
          correctAnswers: 1,
          totalQuestions: 10,
        },
        {
          period: "2026-12-03",
          gamesPlayed: 1,
          totalPoints: 2000,
          correctAnswers: 2,
          totalQuestions: 10,
        },
      ],
      [],
    );

    expect(result.results.map((entry) => entry.period)).toEqual([
      "2026-12-03",
      "2026-12-05",
    ]);
  });

  it("vrne prazen seznam, če uporabnik še nima zaključenih iger", () => {
    const result = formatScoreHistory("day", [], []);

    expect(result).toEqual({
      groupBy: "day",
      results: [],
    });
  });
});
