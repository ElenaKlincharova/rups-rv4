import { describe, expect, it } from "vitest";
import {
  normalizeMixedAnswer,
  scoreGeopoliticsCountry,
  scoreHistoricalLandmarkLocation,
  scoreMapFeatureAnswer,
  scoreMixedShapeAnswer,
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

  describe("scoreMixedShapeAnswer", () => {
    const shape = {
      coordinates: [[0, 0], [1, 0]] as [number, number][],
      toleranceKm: 60,
    };

    it("awards full credit close to a river line", () => {
      expect(scoreMixedShapeAnswer({ lng: 0.5, lat: 0.2 }, shape).correctness).toBe("yes");
    });

    describe("scoreMapFeatureAnswer", () => {
      it("accepts a map click anywhere inside a country the river crosses", () => {
        expect(
          scoreMapFeatureAnswer(
            { lng: 30, lat: 13 },
            {
              coordinates: [[32.5, 15.5], [31.5, 24]],
              toleranceKm: 100,
              countries: ["Sudan", "Egypt"],
            },
          ),
        ).toEqual({ distanceKm: 0, correctness: "yes", points: 1000 });
      });

      it("continues to score map clicks by distance to the river line elsewhere", () => {
        expect(
          scoreMapFeatureAnswer(
            { lng: 0.5, lat: 0.2 },
            { coordinates: [[0, 0], [1, 0]], toleranceKm: 60, countries: ["Sudan"] },
          ).correctness,
        ).toBe("yes");
      });
    });

    it("applies partial and no-credit distance bands to a shape", () => {
      expect(scoreMixedShapeAnswer({ lng: 0.5, lat: 1 }, shape).correctness).toBe("partially");
      expect(scoreMixedShapeAnswer({ lng: 0.5, lat: 3 }, shape).correctness).toBe("no");
    });

    it("scores a mountain peak represented by a single coordinate", () => {
      expect(
        scoreMixedShapeAnswer(
          { lng: 0, lat: 0 },
          { coordinates: [[0, 0]], toleranceKm: 25 },
        ),
      ).toMatchObject({ correctness: "yes", points: 1000, distanceKm: 0 });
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
