import { describe, expect, it } from "vitest";
import {
  normalizeMixedAnswer,
  scoreHistoricalLandmarkLocation,
} from "./mixedGameLogic.js";

const pointAtDistance = (distanceKm: number) => ({
  lng: (distanceKm / 6371) * (180 / Math.PI),
  lat: 0,
});

describe("normalizeMixedAnswer", () => {
  it("ignores case, diacritics, punctuation, and repeated whitespace", () => {
    expect(normalizeMixedAnswer("  ŠKOCJANSKE—JAME!  ")).toBe("skocjanske jame");
  });
});

describe("scoreHistoricalLandmarkLocation", () => {
  const correct = { lng: 0, lat: 0 };

  it("awards full credit within the landmark tolerance", () => {
    expect(scoreHistoricalLandmarkLocation(pointAtDistance(59), correct)).toMatchObject({
      correctness: "yes",
      points: 1000,
    });
  });

  it("returns partial feedback between full and partial tolerances", () => {
    expect(scoreHistoricalLandmarkLocation(pointAtDistance(100), correct)).toMatchObject({
      correctness: "partially",
      points: expect.any(Number),
    });
  });

  it("marks guesses beyond the partial tolerance incorrect", () => {
    expect(scoreHistoricalLandmarkLocation(pointAtDistance(241), correct)).toMatchObject({
      correctness: "no",
    });
  });
});
