import { describe, expect, it } from "vitest";
import {
  normalizeMixedAnswer,
  scoreGeopoliticsCountry,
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

  describe("scoreGeopoliticsCountry", () => {
    it("awards full credit for a map click inside the correct country", () => {
      expect(
        scoreGeopoliticsCountry({ lng: 2.3522, lat: 48.8566 }, "France"),
      ).toEqual({ distanceKm: 0, correctness: "yes", points: 1000 });
    });

    it("awards partial or no credit based on distance from the country's border", () => {
      const nearby = scoreGeopoliticsCountry(
        { lng: -0.1276, lat: 51.5072 },
        "France",
      );
      const distant = scoreGeopoliticsCountry(
        { lng: 139.6917, lat: 35.6895 },
        "France",
      );

      expect(nearby.correctness).toBe("partially");
      expect(nearby.points).toBeGreaterThan(0);
      expect(distant.correctness).toBe("no");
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
