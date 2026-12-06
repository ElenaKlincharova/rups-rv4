import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { isAcceptedCountryName } from "./countryGuess.js";
import { seedGuessCountries } from "./db/seedGuessCountries.js";

type MapFeature = { properties: { country: string } };

const worldMap = JSON.parse(
  readFileSync(new URL("../../frontend/ui/api/world.geo.json", import.meta.url), "utf8"),
) as { features: MapFeature[] };
const mockCountries = JSON.parse(
  readFileSync(
    new URL("../../frontend/ui/api/mockCountryGuessCountries.json", import.meta.url),
    "utf8",
  ),
);
const normalize = (name: string) =>
  name.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().replace(/\s+/g, " ").trim();
const getCountryByMapName = (mapName: string) => {
  const country = seedGuessCountries.find(({ mapCountries }) => mapCountries.includes(mapName));
  if (!country) {
    throw new Error(`Missing country for map feature "${mapName}".`);
  }
  return country;
};

describe("country guess data", () => {
  it("covers every world-map feature exactly once and matches the mock dataset", () => {
    const mapCountries = seedGuessCountries.flatMap(({ mapCountries }) => mapCountries);

    expect(seedGuessCountries).toHaveLength(242);
    expect(seedGuessCountries.map(({ id }) => id).sort((a, b) => a - b)).toEqual(
      Array.from({ length: 242 }, (_, index) => index + 1),
    );
    expect(seedGuessCountries.slice(0, 43).map(({ id }) => id)).toEqual(
      Array.from({ length: 43 }, (_, index) => index + 1),
    );
    expect(new Set(mapCountries).size).toBe(242);
    expect([...mapCountries].sort()).toEqual(
      worldMap.features.map(({ properties }) => properties.country).sort(),
    );
    expect(mockCountries).toEqual(seedGuessCountries);
  });

  it("keeps all accepted names unambiguous after answer normalization", () => {
    const acceptedNames = seedGuessCountries.flatMap(({ name, aliases = [] }) => [
      name,
      ...aliases,
    ]);

    expect(new Set(acceptedNames.map(normalize)).size).toBe(acceptedNames.length);
  });

  it("accepts Slovenian and common alternative names for localized countries", () => {
    const unitedStates = getCountryByMapName("United States of America");
    const czechia = getCountryByMapName("Czech Republic");

    expect(isAcceptedCountryName("ZDA", [unitedStates.name, ...(unitedStates.aliases ?? [])])).toBe(
      true,
    );
    expect(
      isAcceptedCountryName("združene države", [unitedStates.name, ...(unitedStates.aliases ?? [])]),
    ).toBe(true);
    expect(isAcceptedCountryName("Czechia", [czechia.name, ...(czechia.aliases ?? [])])).toBe(true);
  });

  it("gives Northern Cyprus its own answer and map feature", () => {
    const cyprus = getCountryByMapName("Cyprus");
    const northernCyprus = getCountryByMapName("Turkish Republic of Northern Cyprus");

    expect(cyprus.mapCountries).toEqual(["Cyprus"]);
    expect(northernCyprus.name).toBe("Severni Ciper");
  });
});
