import { randomUUID } from "node:crypto";
import type { Request, Response } from "express";
import { describe, expect, it, vi } from "vitest";

process.env.JWT_SECRET ??= "vitest-test-secret-that-is-at-least-32-characters";

const { createToken, optionalAuth } = await import("./auth.js");

const runMiddleware = (authorization?: string) => {
  const req = { headers: { authorization } } as Request;
  const res = { locals: {} } as Response;
  const next = vi.fn();

  optionalAuth(req, res, next);
  return { res, next };
};

describe("optionalAuth", () => {
  it("sets res.locals.userId when a valid bearer token is provided", () => {
    const userId = randomUUID();
    const { res, next } = runMiddleware(`Bearer ${createToken(userId)}`);

    expect(res.locals.userId).toBe(userId);
    expect(next).toHaveBeenCalledOnce();
  });

  it("allows guests through when no token is provided", () => {
    const { res, next } = runMiddleware();

    expect(res.locals.userId).toBeUndefined();
    expect(next).toHaveBeenCalledOnce();
  });

  it("allows guests through when the token is invalid", () => {
    const { res, next } = runMiddleware("Bearer invalid-token");

    expect(res.locals.userId).toBeUndefined();
    expect(next).toHaveBeenCalledOnce();
  });
});
