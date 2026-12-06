import { and, asc, eq } from "drizzle-orm";
import { db } from "./db/index.js";
import { gameModes } from "./db/schema.js";

// Aktivni načini igre v vrstnem redu, kot jih prikaže meni
export const listGameModes = () =>
  db
    .select({ id: gameModes.id, slug: gameModes.slug, kind: gameModes.kind, category: gameModes.category })
    .from(gameModes)
    .where(eq(gameModes.active, true))
    .orderBy(asc(gameModes.sortOrder), asc(gameModes.id));

// Igra na zemljevidu po imenu, ki ga pošlje frontend (npr. "cities"); undefined, če ne obstaja
export const findMapGameMode = async (slug: unknown) => {
  if (typeof slug !== "string") return undefined;
  const [mode] = await db
    .select({ slug: gameModes.slug, category: gameModes.category })
    .from(gameModes)
    .where(and(eq(gameModes.slug, slug), eq(gameModes.kind, "map"), eq(gameModes.active, true)));
  return mode?.category ? { slug: mode.slug, category: mode.category } : undefined;
};

export const findGameModeById = async (id: number) => {
  const [mode] = await db
    .select({ id: gameModes.id, slug: gameModes.slug, kind: gameModes.kind })
    .from(gameModes)
    .where(and(eq(gameModes.id, id), eq(gameModes.active, true)));
  return mode;
};