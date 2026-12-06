import { describe, expect, it } from "vitest";

process.env.DATABASE_URL ??= "postgres://test:test@localhost:5432/test";
process.env.JWT_SECRET ??= "vitest-test-secret-that-is-at-least-32-characters";

const { formatLeaderboard } = await import("./routes/leaderboard.js");

describe("formatLeaderboard", () => {
  it("vrne rezultate v obliki name, score in rank", () => {
    const rows = [
      { userId: "user-1", name: "Ana", score: 1000 },
      { userId: "user-2", name: "Boris", score: 800 },
      { userId: "user-3", name: "Cene", score: 600 },
    ];

    const result = formatLeaderboard(rows);

    expect(result).toEqual([
      { name: "Ana", score: 1000, rank: 1 },
      { name: "Boris", score: 800, rank: 2 },
      { name: "Cene", score: 600, rank: 3 },
    ]);
  });

  it("vrne največ 10 najboljših uporabnikov", () => {
    const rows = Array.from({ length: 15 }, (_, index) => ({
      userId: `user-${index + 1}`,
      name: `User ${index + 1}`,
      score: 1500 - index * 100,
    }));

    const result = formatLeaderboard(rows);

    expect(result).toHaveLength(10);
    expect(result[0].rank).toBe(1);
    expect(result[9].rank).toBe(10);
  });

  it("doda trenutnega uporabnika, če ni med prvimi desetimi", () => {
    const rows = Array.from({ length: 12 }, (_, index) => ({
      userId: `user-${index + 1}`,
      name: `User ${index + 1}`,
      score: 1500 - index * 100,
    }));

    const result = formatLeaderboard(rows, "user-12");

    expect(result).toHaveLength(11);
    expect(result[10]).toEqual({
      name: "User 12",
      score: 400,
      rank: 12,
    });
  });

  it("ne doda trenutnega uporabnika še enkrat, če je že med prvimi desetimi", () => {
    const rows = Array.from({ length: 12 }, (_, index) => ({
      userId: `user-${index + 1}`,
      name: `User ${index + 1}`,
      score: 1500 - index * 100,
    }));

    const result = formatLeaderboard(rows, "user-2");

    expect(result).toHaveLength(10);
    expect(result.filter((row) => row.name === "User 2")).toHaveLength(1);
  });

  it("ne razkrije userId v odgovoru", () => {
    const rows = [
      { userId: "private-user-id", name: "Ana", score: 1000 },
    ];

    const result = formatLeaderboard(rows);

    expect(result[0]).not.toHaveProperty("userId");
  });
});
