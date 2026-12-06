import { describe, expect, it, vi } from "vitest";
import { claimCompletedGame } from "./gameClaims.js";

describe("claimCompletedGame", () => {
  const userId = "user-123";
  const gameId = "game-123";

  it("prevzame zaključeno guest igro", async () => {
    const updateOwner = vi.fn().mockResolvedValue(undefined);

    const result = await claimCompletedGame(
      {
        id: gameId,
        userId: null,
        finishedAt: new Date(),
      },
      userId,
      updateOwner,
    );

    expect(result).toEqual({
      status: 200,
      body: {
        gameId,
        claimed: true,
      },
    });

    expect(updateOwner).toHaveBeenCalledOnce();
  });

  it("dovoli ponovni prevzem igre istega uporabnika brez posodobitve", async () => {
    const updateOwner = vi.fn();

    const result = await claimCompletedGame(
      {
        id: gameId,
        userId,
        finishedAt: new Date(),
      },
      userId,
      updateOwner,
    );

    expect(result).toEqual({
      status: 200,
      body: {
        gameId,
        claimed: false,
      },
    });

    expect(updateOwner).not.toHaveBeenCalled();
  });

  it("zavrne nedokončano igro", async () => {
    const updateOwner = vi.fn();

    const result = await claimCompletedGame(
      {
        id: gameId,
        userId: null,
        finishedAt: null,
      },
      userId,
      updateOwner,
    );

    expect(result.status).toBe(409);
    expect(updateOwner).not.toHaveBeenCalled();
  });

  it("zavrne igro, ki pripada drugemu uporabniku", async () => {
    const updateOwner = vi.fn();

    const result = await claimCompletedGame(
      {
        id: gameId,
        userId: "another-user",
        finishedAt: new Date(),
      },
      userId,
      updateOwner,
    );

    expect(result.status).toBe(403);
    expect(updateOwner).not.toHaveBeenCalled();
  });

  it("vrne 404, če igra ne obstaja", async () => {
    const updateOwner = vi.fn();

    const result = await claimCompletedGame(
      undefined,
      userId,
      updateOwner,
    );

    expect(result.status).toBe(404);
    expect(updateOwner).not.toHaveBeenCalled();
  });
});
