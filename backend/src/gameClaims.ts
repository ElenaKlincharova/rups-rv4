export interface ClaimableGame {
  id: string;
  userId: string | null;
  finishedAt: Date | null;
}

export type ClaimResult =
  | {
      status: 200;
      body: {
        gameId: string;
        claimed: boolean;
      };
    }
  | {
      status: 403 | 404 | 409;
      body: {
        error: string;
      };
    };

// Preveri ali lahko uporabnik prevzame zaključeno igro
export const claimCompletedGame = async (
  game: ClaimableGame | undefined,
  userId: string,
  updateOwner: () => Promise<unknown>,
): Promise<ClaimResult> => {
  if (!game) {
    return {
      status: 404,
      body: { error: "Igra ne obstaja" },
    };
  }

  if (!game.finishedAt) {
    return {
      status: 409,
      body: { error: "Igre, ki še ni zaključena, ni mogoče prevzeti" },
    };
  }

  // Ponovni prevzem iste igre s strani istega uporabnika je dovoljen
  if (game.userId === userId) {
    return {
      status: 200,
      body: {
        gameId: game.id,
        claimed: false,
      },
    };
  }

  if (game.userId !== null) {
    return {
      status: 403,
      body: { error: "Igra pripada drugemu uporabniku" },
    };
  }

  await updateOwner();

  return {
    status: 200,
    body: {
      gameId: game.id,
      claimed: true,
    },
  };
};
