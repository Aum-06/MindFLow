import { describe, expect, it } from "vitest";
import { AppError, isAppError } from "../../../src/http/errors.js";

describe("AppError", () => {
  it("maps codes to statuses", () => {
    expect(AppError.badRequest("x").status).toBe(400);
    expect(AppError.unauthorized().status).toBe(401);
    expect(AppError.forbidden().status).toBe(403);
    expect(AppError.notFound().status).toBe(404);
    expect(AppError.conflict("x").status).toBe(409);
    expect(AppError.validation().status).toBe(422);
    expect(AppError.internal().status).toBe(500);
  });

  it("exposes 4xx messages but not 5xx", () => {
    expect(AppError.badRequest("visible").expose).toBe(true);
    expect(AppError.internal().expose).toBe(false);
  });

  it("carries code, details, and cause", () => {
    const cause = new Error("boom");
    const err = new AppError("CONFLICT", "dup", { details: { id: 1 }, cause });
    expect(err.code).toBe("CONFLICT");
    expect(err.details).toEqual({ id: 1 });
    expect(err.cause).toBe(cause);
  });

  it("isAppError narrows correctly", () => {
    expect(isAppError(AppError.notFound())).toBe(true);
    expect(isAppError(new Error("plain"))).toBe(false);
    expect(isAppError("nope")).toBe(false);
  });
});
