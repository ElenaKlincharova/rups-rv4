import { describe, expect, it } from "vitest";
import {
  MAX_POINTS,
  pointsForDistance,
  scoreAnswer,
  scoreCountryAnswer,
  scoreShapeAnswer,
} from "./scoring.js";
import { isAcceptedCountryName } from "./countryGuess.js";

// Izračunamo koordinato na ekvatorju za določeno razdaljo v kilometrih
// Tako lahko natančno preverimo pragove točkovanja
const pointAtDistance = (distanceKm: number) => ({
  lng: (distanceKm / 6371) * (180 / Math.PI),
  lat: 0,
});

const origin = { lng: 0, lat: 0 };

describe("pointsForDistance", () => {
  it("dodeli največ točk do vključno 50 km", () => {
    expect(pointsForDistance(0)).toBe(MAX_POINTS);
    expect(pointsForDistance(50)).toBe(MAX_POINTS);
  });

  it("zmanjšuje točke po 50 km z eksponentno formulo", () => {
    expect(pointsForDistance(3050)).toBe(
      Math.round(MAX_POINTS * Math.exp(-(3050 - 50) / 3000)),
    );
    expect(pointsForDistance(5000)).toBeLessThan(MAX_POINTS);
    expect(pointsForDistance(5000)).toBeGreaterThan(0);
  });

  it("dodeli malo točk pri zelo velikih svetovnih razdaljah", () => {
    expect(pointsForDistance(10000)).toBeLessThan(100);
    expect(pointsForDistance(20000)).toBeGreaterThanOrEqual(0);
  });
});

describe("scoreAnswer", () => {
  it("izračuna razdaljo med koordinatama s Haversinovo formulo", () => {
    const result = scoreAnswer(origin, { lng: 1, lat: 0 });

    expect(result.distanceKm).toBeCloseTo(111.195, 2);
    expect(result.correctness).toBe("partially");
  });

  it("vrne nič kilometrov in največ točk za enaki koordinati", () => {
    expect(scoreAnswer(origin, origin)).toEqual({
      distanceKm: 0,
      correctness: "yes",
      points: MAX_POINTS,
    });
  });

  it.each([
    [100, "yes"],
    [100.01, "partially"],
    [1000, "partially"],
    [1000.01, "no"],
  ] as const)(
    "uporabi pravilen prag pravilnosti pri %s km",
    (distance, expected) => {
      const result = scoreAnswer(origin, pointAtDistance(distance));
      expect(result.correctness).toBe(expected);
    },
  );

  it("dodeli največ točk pri razdalji 50 km", () => {
    expect(scoreAnswer(origin, pointAtDistance(50)).points).toBe(
      MAX_POINTS,
    );
  });

  it("zmanjšuje točke pri svetovnih razdaljah", () => {
    const result = scoreAnswer(origin, pointAtDistance(5000));

    expect(result.points).toBeGreaterThan(0);
    expect(result.points).toBeLessThan(MAX_POINTS);
  });
});

describe("scoreCountryAnswer", () => {
  it("dodeli največ točk, če je odgovor znotraj pravilne države", () => {
    // Pariz je znotraj Francije
    expect(
      scoreCountryAnswer(
        { lng: 2.3522, lat: 48.8566 },
        origin,
        "France",
      ),
    ).toEqual({
      distanceKm: 0,
      correctness: "yes",
      points: MAX_POINTS,
    });
  });

  it("ocenjuje odgovor zunaj države glede na oddaljenost od njene meje", () => {
    // Berlin je zunaj Francije
    const result = scoreCountryAnswer(
      { lng: 13.405, lat: 52.52 },
      origin,
      "France",
    );

    expect(result.distanceKm).toBeGreaterThan(500);
    expect(result.correctness).toBe("no");
    expect(result.points).toBeGreaterThan(0);
    expect(result.points).toBeLessThan(MAX_POINTS);
  });

  it("vrže razumljivo napako za državo, ki je ni v GeoJSON", () => {
    expect(() =>
      scoreCountryAnswer(origin, origin, "Atlantis"),
    ).toThrow("Država Atlantis nima obrisa v world.geo.json");
  });

  it("dodeli največ točk za odgovor znotraj države zunaj Evrope", () => {
    // Brasilia je znotraj Brazilije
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

  it("ocenjuje oddaljenost od meje države zunaj Evrope", () => {
    // Seul je zunaj Japonske
    const result = scoreCountryAnswer(
      { lng: 126.978, lat: 37.5665 },
      origin,
      "Japan",
    );

    expect(result.distanceKm).toBeGreaterThan(250);
    expect(result.correctness).toBe("partially");
    expect(result.points).toBeGreaterThan(0);
    expect(result.points).toBeLessThan(MAX_POINTS);
  });
});

describe("isAcceptedCountryName", () => {
  it("sprejme imena ne glede na velikost črk in okoliške presledke", () => {
    expect(isAcceptedCountryName("  sLoVeNiJa  ", ["Slovenija"])).toBe(
      true,
    );
  });

  it("sprejme imena brez diakritičnih znakov", () => {
    expect(isAcceptedCountryName("Cote d Ivoire", ["Côte d Ivoire"])).toBe(
      true,
    );
  });

  it("normalizira več zaporednih presledkov", () => {
    expect(
      isAcceptedCountryName("Bosna   in    Hercegovina", [
        "Bosna in Hercegovina",
      ]),
    ).toBe(true);
  });

  it("zavrne ime, ki ni med sprejetimi imeni", () => {
    expect(
      isAcceptedCountryName("Slovakia", ["Slovenija", "Slovaška"]),
    ).toBe(false);
  });
});

describe("scoreShapeAnswer", () => {
  const riverCoordinates: [number, number][] = [
    [0, 0],
    [2, 0],
  ];

  it("dodeli največ točk za odgovor neposredno na liniji", () => {
    const result = scoreShapeAnswer(
      { lng: 1, lat: 0 },
      riverCoordinates,
    );

    expect(result.distanceKm).toBeCloseTo(0, 5);
    expect(result.correctness).toBe("yes");
    expect(result.points).toBe(MAX_POINTS);
  });

  it("izračuna razdaljo do najbližje točke na liniji", () => {
    const result = scoreShapeAnswer(
      { lng: 1, lat: 1 },
      riverCoordinates,
    );

    expect(result.distanceKm).toBeCloseTo(111.195, 1);
    expect(result.correctness).toBe("partially");
    expect(result.points).toBeLessThan(MAX_POINTS);
  });

  it("preveri vse odseke linije in izbere najbližjega", () => {
    const coordinates: [number, number][] = [
      [0, 0],
      [1, 0],
      [1, 2],
    ];

    const result = scoreShapeAnswer(
      { lng: 1, lat: 1 },
      coordinates,
    );

    expect(result.distanceKm).toBeCloseTo(0, 5);
    expect(result.points).toBe(MAX_POINTS);
  });
});