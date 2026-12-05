import { describe, expect, it } from "vitest";
import {
  MAX_POINTS,
  pointsForDistance,
  scoreAnswer,
  scoreCountryAnswer,
} from "./scoring.js";
import { isAcceptedCountryName } from "./countryGuess.js";

// Converts a distance along the equator into a longitude difference.
// This lets the tests exercise the scoring thresholds without relying on
// approximate hand-picked coordinates.
const pointAtDistance = (distanceKm: number) => ({
  lng: (distanceKm / 6371) * (180 / Math.PI),
  lat: 0,
});

const origin = { lng: 0, lat: 0 };

describe("pointsForDistance", () => {
  it("awards the maximum points up to and including 25 km", () => {
    expect(pointsForDistance(0)).toBe(MAX_POINTS);
    expect(pointsForDistance(25)).toBe(MAX_POINTS);
  });

  it("reduces points after 25 km using the exponential formula", () => {
    expect(pointsForDistance(625)).toBe(
      Math.round(MAX_POINTS * Math.exp(-(625 - 25) / 600)),
    );
    expect(pointsForDistance(1000)).toBeLessThan(MAX_POINTS);
    expect(pointsForDistance(1000)).toBeGreaterThan(0);
  });
});

describe("scoreAnswer", () => {
  it("calculates the distance between two coordinates using the haversine formula", () => {
    const result = scoreAnswer(origin, { lng: 1, lat: 0 });

    expect(result.distanceKm).toBeCloseTo(111.195, 2);
    expect(result.correctness).toBe("partially");
  });

  it("returns zero distance and maximum points for identical coordinates", () => {
    expect(scoreAnswer(origin, origin)).toEqual({
      distanceKm: 0,
      correctness: "yes",
      points: MAX_POINTS,
    });
  });

  it.each([
    [50, "yes"],
    [50.01, "partially"],
    [250, "partially"],
    [250.01, "no"],
  ] as const)("uses the correct correctness threshold at %s km", (distance, expected) => {
    const result = scoreAnswer(origin, pointAtDistance(distance));
    expect(result.correctness).toBe(expected);
  });

  it("awards maximum points at the 25 km points threshold", () => {
    expect(scoreAnswer(origin, pointAtDistance(25)).points).toBe(MAX_POINTS);
  });
});

describe("scoreCountryAnswer", () => {
  it("awards maximum points when the answer is inside the requested country", () => {
    // Paris is inside France. The correctAnswer coordinate is not used by
    // country scoring; the country's geographic boundary is used instead.
    expect(
      scoreCountryAnswer(
        { lng: 2.3522, lat: 48.8566 },
        origin,
        "France",
      ),
    ).toEqual({ distanceKm: 0, correctness: "yes", points: MAX_POINTS });
  });

  it("scores an answer outside the requested country by distance to its border", () => {
    // Berlin is outside France and far beyond the 250 km correctness threshold.
    const result = scoreCountryAnswer(
      { lng: 13.405, lat: 52.52 },
      origin,
      "France",
    );

    expect(result.distanceKm).toBeGreaterThan(250);
    expect(result.correctness).toBe("no");
    expect(result.points).toBeGreaterThan(0);
    expect(result.points).toBeLessThan(MAX_POINTS);
  });

  it("throws an informative error for a country missing from the GeoJSON data", () => {
    expect(() => scoreCountryAnswer(origin, origin, "Atlantis")).toThrow(
      "Država Atlantis nima obrisa v world.geo.json",
    );
  });

  it("awards maximum points when the answer is inside a country outside Europe", () => {
    // Brasilia je znotraj Brazila
    expect(
      scoreCountryAnswer(
        { lng: -47.8825, lat: -15.7942 },
        origin,
        "Brazil",
      ),
    ).toEqual({
      distanceKm: 0,
      correctness: "yes",
      points: MAX_POINTS,
    });
  });

  it("scores an answer outside a country outside Europe by distance to its border", () => {
    // Seul je zunaj Japonske
    const result = scoreCountryAnswer(
      { lng: 126.978, lat: 37.5665 },
      origin,
      "Japan",
    );

    expect(result.distanceKm).toBeGreaterThan(250);
    expect(result.correctness).toBe("no");
    expect(result.points).toBeGreaterThan(0);
    expect(result.points).toBeLessThan(MAX_POINTS);
  });

});

describe("isAcceptedCountryName", () => {
  it("accepts names regardless of letter case and surrounding whitespace", () => {
    expect(isAcceptedCountryName("  sLoVeNiJa  ", ["Slovenija"])).toBe(true);
  });

  it("accepts names when diacritics are omitted", () => {
    expect(isAcceptedCountryName("Cote d Ivoire", ["Côte d Ivoire"])).toBe(true);
  });

  it("normalizes repeated internal whitespace", () => {
    expect(isAcceptedCountryName("Bosna   in    Hercegovina", ["Bosna in Hercegovina"])).toBe(true);
  });

  it("rejects a name that is not in the accepted names", () => {
    expect(isAcceptedCountryName("Slovakia", ["Slovenija", "Slovaška"])).toBe(false);
  });
});
