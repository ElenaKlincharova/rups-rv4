import { Router } from "express";
import { optionalAuth } from "../auth.js";

export const leaderboardRouter = Router();
leaderboardRouter.use(optionalAuth);

// Rezultatov še ne shranjujemo, zato je lestvica prazna
leaderboardRouter.get("/", (req, res) => {
  if (!/^\d+$/.test(String(req.query.gameModeId))) {
    res.status(400).json({ error: "Parameter gameModeId mora biti število" });
    return;
  }

  res.json([]);
});
