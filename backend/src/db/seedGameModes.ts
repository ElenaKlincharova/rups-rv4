import type { NewGameMode } from "./schema.js";

// Številke so enake kot v GAME_MODES na frontendu, kjer so tudi imena, opisi in ikone
export const seedGameModes: NewGameMode[] = [
  { id: 1, slug: "cities", kind: "map", category: "capitals", sortOrder: 1, active: true },
  { id: 2, slug: "countries", kind: "map", category: "countries", sortOrder: 2, active: true },
  { id: 3, slug: "guess_country", kind: "country_guess", category: null, sortOrder: 3, active: true },
  { id: 4, slug: "historical_landmarks", kind: "mixed", category: "historical_landmarks", sortOrder: 4, active: true },
  { id: 5, slug: "geopolitics", kind: "mixed", category: "geopolitics", sortOrder: 5, active: true },
  { id: 6, slug: "image_recognition", kind: "mixed", category: "image_recognition", sortOrder: 6, active: true },
  { id: 7, slug: "rivers", kind: "mixed", category: "rivers", sortOrder: 7, active: true },
  { id: 8, slug: "mountains", kind: "mixed", category: "mountains", sortOrder: 8, active: true },
  { id: 9, slug: "major_cities", kind: "map", category: "cities", sortOrder: 9, active: true },
  { id: 10, slug: "landforms", kind: "map", category: "landforms", sortOrder: 10, active: true },
  { id: 11, slug: "seas", kind: "map", category: "seas", sortOrder: 11, active: true },
  { id: 12, slug: "islands", kind: "map", category: "islands", sortOrder: 12, active: true },
  { id: 13, slug: "lakes", kind: "map", category: "lakes", sortOrder: 13, active: true },
  { id: 14, slug: "basins", kind: "map", category: "basins", sortOrder: 14, active: true },
];