import { describe, expect, it } from "vitest";
import { rankDailyAttempts } from "./dailyRanking.js";

const attempt = (username: string, score: number, correctAnswers: number, minute: number) => ({
  userId: `id-${username}`,
  username,
  score,
  correctAnswers,
  finishedAt: new Date(Date.UTC(2026, 11, 6, 10, minute)),
});

describe("rankDailyAttempts", () => {
  it("razvrsti po točkah od največ do najmanj", () => {
    const result = rankDailyAttempts([attempt("ana", 5000, 5, 1), attempt("bor", 9000, 9, 2), attempt("cene", 7000, 7, 3)]);
    expect(result.map(({ username, rank }) => [username, rank])).toEqual([
      ["bor", 1],
      ["cene", 2],
      ["ana", 3],
    ]);
  });

  it("pri enakih točkah da prednost več pravilnim odgovorom", () => {
    const result = rankDailyAttempts([attempt("ana", 8000, 7, 1), attempt("bor", 8000, 8, 2)]);
    expect(result.map(({ username, rank }) => [username, rank])).toEqual([
      ["bor", 1],
      ["ana", 2],
    ]);
  });

  it("enak rezultat deli mesto, naslednje mesto se preskoči", () => {
    const result = rankDailyAttempts([
      attempt("ana", 6000, 6, 5),
      attempt("bor", 9000, 9, 1),
      attempt("cene", 6000, 6, 2),
      attempt("dani", 3000, 3, 3),
    ]);
    expect(result.map(({ username, rank }) => [username, rank])).toEqual([
      ["bor", 1],
      ["cene", 2],
      ["ana", 2],
      ["dani", 4],
    ]);
  });

  it("vrne prazen seznam, ko še nihče ni zaključil izziva", () => {
    expect(rankDailyAttempts([])).toEqual([]);
  });
});