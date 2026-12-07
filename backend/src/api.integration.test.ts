// PAZITE ELENA I ALEKSANDRA
// Tečejo samo, ko je nastavljen TEST_DATABASE_URL; baza se pred testi izprazni,
// zato mora biti ločena testna baza (ime mora vsebovati "test").
import { execSync } from "node:child_process";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;
const backendDir = fileURLToPath(new URL("..", import.meta.url));

type Json = Record<string, unknown>;
type MapQuestion = { id: number; prompt: string; hint: string; fact: string };

describe.skipIf(!TEST_DATABASE_URL)("API: igra, odgovori, zaključek in lestvica", () => {
  let server: Server;
  let baseUrl = "";
  let sql: (text: string, params?: unknown[]) => Promise<Json[]>;
  let closeDb: () => Promise<void>;
  let scoreAnswer: typeof import("./scoring.js").scoreAnswer;

  const request = async (method: string, path: string, body?: unknown, token?: string) => {
    const response = await fetch(`${baseUrl}${path}`, {
      method,
      headers: {
        ...(body === undefined ? {} : { "content-type": "application/json" }),
        ...(token ? { authorization: `Bearer ${token}` } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    return { status: response.status, body: (await response.json()) as Json };
  };

  const register = async (username: string) => {
    const { status, body } = await request("POST", "/auth/register", {
      email: `${username}@test.si`,
      username,
      password: "testno-geslo-123",
    });
    expect(status).toBe(201);
    return body.token as string;
  };

  const createGame = async (token?: string, type = "cities") => {
    const { status, body } = await request("POST", "/games", { type }, token);
    expect(status).toBe(201);
    return { id: body.id as string, questions: body.questions as MapQuestion[] };
  };

  const correctLocation = async (questionId: number) => {
    const [row] = await sql("SELECT lng, lat FROM questions WHERE id = $1", [questionId]);
    return { lng: Number(row.lng), lat: Number(row.lat) };
  };

  const playGame = async (token: string | undefined, exact: number, type = "cities") => {
    const game = await createGame(token, type);
    let expectedPoints = 0;
    for (const [index, question] of game.questions.entries()) {
      const location = await correctLocation(question.id);
      const answer = index < exact ? location : { lng: location.lng > 0 ? location.lng - 170 : location.lng + 170, lat: -location.lat };
      const { status, body } = await request("POST", "/questions/check", { gameId: game.id, questionId: question.id, answer }, token);
      expect(status).toBe(200);
      expectedPoints += body.points as number;
    }
    const finish = await request("POST", `/games/${game.id}/finish`, undefined, token);
    expect(finish.status).toBe(200);
    expect(finish.body.totalPoints).toBe(expectedPoints);
    return { gameId: game.id, totalPoints: expectedPoints };
  };

  beforeAll(async () => {
    const url = TEST_DATABASE_URL as string;
    if (!new URL(url).pathname.includes("test")) {
      throw new Error("TEST_DATABASE_URL mora kazati na ločeno testno bazo (ime z 'test'), ker se baza izprazni");
    }
    process.env.DATABASE_URL = url;
    process.env.JWT_SECRET ??= "vitest-test-secret-that-is-at-least-32-characters";

    const { pool, db } = await import("./db/index.js");
    sql = async (text, params) => (await pool.query(text, params)).rows as Json[];
    closeDb = () => pool.end();

    // Vsak zagon začne s prazno bazo, migracijami in seedom
    await sql("DROP SCHEMA IF EXISTS drizzle CASCADE");
    await sql("DROP SCHEMA public CASCADE");
    await sql("CREATE SCHEMA public");
    const { migrate } = await import("drizzle-orm/node-postgres/migrator");
    await migrate(db, { migrationsFolder: `${backendDir}drizzle` });
    execSync("npx tsx src/db/seed.ts", { cwd: backendDir, env: { ...process.env, DATABASE_URL: url }, stdio: "ignore" });

    ({ scoreAnswer } = await import("./scoring.js"));
    const { app } = await import("./app.js");
    server = app.listen(0);
    await new Promise((resolve) => server.once("listening", resolve));
    baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api`;
  }, 120_000);

  afterAll(async () => {
    await new Promise((resolve) => server?.close(resolve));
    await closeDb?.();
  });

  describe("seja igre", () => {
    it("ustvari sejo z 10 vprašanji brez pravilnih odgovorov", async () => {
      const game = await createGame();

      expect(game.questions).toHaveLength(10);
      for (const question of game.questions) {
        expect(Object.keys(question).sort()).toEqual(["fact", "hint", "id", "prompt"]);
      }
      const rows = await sql("SELECT question_id FROM game_session_questions WHERE game_id = $1 ORDER BY position", [game.id]);
      expect(rows.map((row) => row.question_id)).toEqual(game.questions.map((question) => question.id));
    });

    it("zavrne neznan način igre", async () => {
      const { status } = await request("POST", "/games", { type: "ne-obstaja" });
      expect(status).toBe(400);
    });

    it("filters map questions by continent and rejects incomplete games", async () => {
      const europeGame = await request("POST", "/games", {
        type: "cities",
        continent: "europe",
      });
      expect(europeGame.status).toBe(201);

      const continents = await sql(
        `SELECT DISTINCT q.continent FROM game_session_questions gsq
         JOIN questions q ON q.id = gsq.question_id WHERE gsq.game_id = $1`,
        [europeGame.body.id],
      );
      expect(continents).toEqual([{ continent: "europe" }]);

      const tooSmall = await request("POST", "/games", {
        type: "basins",
        continent: "europe",
      });
      expect(tooSmall.status).toBe(404);
      expect(tooSmall.body.error).toBe("Za izbrano celino v tem načinu igre še ni dovolj vprašanj");
    });
  });

  describe("odgovori in točke na strežniku", () => {
    it("točen odgovor da največ točk", async () => {
      const game = await createGame();
      const question = game.questions[0];
      const location = await correctLocation(question.id);

      const { status, body } = await request("POST", "/questions/check", { gameId: game.id, questionId: question.id, answer: location });

      expect(status).toBe(200);
      expect(body).toMatchObject({ correctness: "yes", points: 1000, correctAnswer: location });
    });

    it("točke izračuna strežnik, točke iz zahteve ne štejejo", async () => {
      const game = await createGame();
      const question = game.questions[0];
      const location = await correctLocation(question.id);
      const answer = { lng: location.lng + 8, lat: location.lat };

      const { status, body } = await request("POST", "/questions/check", {
        gameId: game.id,
        questionId: question.id,
        answer,
        points: 1000,
        correctness: "yes",
      });

      expect(status).toBe(200);
      const expected = scoreAnswer(answer, location);
      expect(body.points).toBe(expected.points);
      expect(body.points).toBeLessThan(1000);
      const [saved] = await sql("SELECT points, correctness FROM game_answers WHERE game_id = $1", [game.id]);
      expect(saved).toEqual({ points: expected.points, correctness: expected.correctness });
    });

    it("drugi odgovor na isto vprašanje zavrne in ohrani prvega", async () => {
      const game = await createGame();
      const question = game.questions[0];
      const location = await correctLocation(question.id);
      const far = { lng: location.lng > 0 ? location.lng - 170 : location.lng + 170, lat: -location.lat };

      const first = await request("POST", "/questions/check", { gameId: game.id, questionId: question.id, answer: far });
      const second = await request("POST", "/questions/check", { gameId: game.id, questionId: question.id, answer: location });

      expect(first.status).toBe(200);
      expect(second.status).toBe(409);
      const rows = await sql("SELECT points FROM game_answers WHERE game_id = $1", [game.id]);
      expect(rows).toEqual([{ points: first.body.points }]);
    });

    it("zavrne vprašanje, ki ne pripada tej seji", async () => {
      const game = await createGame();
      const ids = game.questions.map((question) => question.id);
      const [other] = await sql("SELECT id FROM questions WHERE NOT (id = ANY($1::int[])) LIMIT 1", [ids]);

      const { status } = await request("POST", "/questions/check", {
        gameId: game.id,
        questionId: other.id,
        answer: { lng: 0, lat: 0 },
      });

      expect(status).toBe(404);
    });
  });

  describe("zaključek igre", () => {
    it("sešteje točke in pravilne odgovore ter shrani rezultat", async () => {
      const token = await register("zakljucek");
      const { gameId, totalPoints } = await playGame(token, 3);

      const [session] = await sql("SELECT total_points, correct_answers, finished_at FROM game_sessions WHERE id = $1", [gameId]);
      expect(session.total_points).toBe(totalPoints);
      expect(session.correct_answers).toBe(3);
      expect(session.finished_at).not.toBeNull();
    });

    describe("statistika profila", () => {
      it("does not multiply total points by the number of questions", async () => {
        const token = await register("statistika_tocna");
        await playGame(token, 10, "major_cities");

        const { status, body } = await request("GET", "/me/stats", undefined, token);
        expect(status).toBe(200);
        expect((body.totals as Json).accuracy).toBe(100);
        expect((body.totals as Json).totalPoints).toBe(10_000);
      });
    });

    it("zaključene igre ni mogoče zaključiti ponovno ali vanjo odgovarjati", async () => {
      const game = await createGame();
      expect((await request("POST", `/games/${game.id}/finish`)).status).toBe(200);

      const again = await request("POST", `/games/${game.id}/finish`);
      const answer = await request("POST", "/questions/check", {
        gameId: game.id,
        questionId: game.questions[0].id,
        answer: { lng: 0, lat: 0 },
      });

      expect(again.status).toBe(409);
      expect(answer.status).toBe(409);
    });

    it("vrne 404 za neobstoječo sejo", async () => {
      const { status } = await request("POST", "/games/00000000-0000-0000-0000-000000000000/finish");
      expect(status).toBe(404);
    });
  });

  describe("lestvica", () => {
    let weekly: Json[] = [];
    let allTime: Json[] = [];
    let guestPoints = 0;

    beforeAll(async () => {
      const ana = await register("ana_lestvica");
      const bor = await register("bor_lestvica");

      // Ana: slabša in boljša igra ta teden; šteje najboljša
      await playGame(ana, 2);
      await playGame(ana, 6);
      // Bor: odlična igra pred 8 dnevi, torej pred začetkom tega tedna
      const old = await playGame(bor, 9);
      await sql("UPDATE game_sessions SET finished_at = now() - interval '8 days' WHERE id = $1", [old.gameId]);
      // Gost: vse točno, a ne sme biti na lestvici
      guestPoints = (await playGame(undefined, 10)).totalPoints;

      weekly = (await request("GET", "/leaderboard?gameModeId=1&period=weekly")).body as unknown as Json[];
      allTime = (await request("GET", "/leaderboard?gameModeId=1&period=all")).body as unknown as Json[];
    }, 60_000);

    it("tedenska lestvica upošteva samo igre od ponedeljka naprej", () => {
      const names = weekly.map((entry) => entry.name);
      expect(names).toContain("ana_lestvica");
      expect(names).not.toContain("bor_lestvica");
    });

    it("lestvica vseh časov vsebuje tudi starejše igre", () => {
      expect(allTime.map((entry) => entry.name)).toEqual(expect.arrayContaining(["ana_lestvica", "bor_lestvica"]));
    });

    it("za vsakega igralca šteje njegov najboljši rezultat", async () => {
      const [best] = await sql(
        `SELECT MAX(total_points)::int AS best FROM game_sessions s JOIN users u ON u.id = s.user_id
         WHERE u.username = 'ana_lestvica' AND s.finished_at IS NOT NULL`,
      );
      const ana = weekly.find((entry) => entry.name === "ana_lestvica");
      expect(ana?.score).toBe(best.best);
      expect(weekly.filter((entry) => entry.name === "ana_lestvica")).toHaveLength(1);
    });

    it("igre gostov niso na lestvici", () => {
      // Gost je imel vse odgovore točne, prijavljeni igralci ne
      expect(guestPoints).toBe(10_000);
      expect(allTime.every((entry) => (entry.score as number) < guestPoints)).toBe(true);
    });

    it("mesta so zaporedna, prikazanih je največ 10 igralcev", () => {
      const ranks = allTime.map((entry) => entry.rank);
      expect(ranks).toEqual(ranks.map((_, index) => index + 1));
      expect(allTime.length).toBeLessThanOrEqual(10);
    });

    it("zavrne neveljavno obdobje", async () => {
      const { status } = await request("GET", "/leaderboard?gameModeId=1&period=monthly");
      expect(status).toBe(400);
    });

    it("includes finished mixed-game results in their category leaderboard", async () => {
      const token = await register("lestvica_znamenitosti");
      const [mode] = await sql(
        "SELECT id FROM game_modes WHERE slug = $1 AND kind = 'mixed'",
        ["historical_landmarks"],
      );
      expect(mode).toBeDefined();

      const game = await request(
        "POST",
        "/mixed-games",
        { slug: "historical_landmarks" },
        token,
      );
      expect(game.status).toBe(201);

      const finish = await request(
        "POST",
        `/mixed-games/${game.body.id}/finish`,
        undefined,
        token,
      );
      expect(finish.status).toBe(200);

      const leaderboard = await request(
        "GET",
        `/leaderboard?gameModeId=${mode.id}`,
        undefined,
        token,
      );
      expect(leaderboard.status).toBe(200);
      expect(leaderboard.body).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ name: "lestvica_znamenitosti", score: 0 }),
        ]),
      );
    });
  });
});