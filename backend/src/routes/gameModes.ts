import { Router } from "express";
import { listGameModes } from "../gameModes.js";

export const gameModesRouter = Router();

// GET /api/game-modes
gameModesRouter.get("/", async (_req, res) => {
  res.json(await listGameModes());
});