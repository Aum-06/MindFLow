import { describe, expect, it } from "vitest";
import express from "express";
import request from "supertest";
import { createSilentLogger } from "@mindflow/observability";
import { createErrorHandler } from "../../../src/http/middleware/error-handler.js";
import { AppError } from "../../../src/http/errors.js";

function appThatThrows(error: unknown) {
  const app = express();
  app.get("/boom", () => {
    throw error;
  });
  app.use(createErrorHandler(createSilentLogger()));
  return app;
}

describe("errorHandler", () => {
  it("exposes 4xx AppError messages", async () => {
    const res = await request(appThatThrows(AppError.forbidden("nope"))).get("/boom");
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe("FORBIDDEN");
    expect(res.body.error.message).toBe("nope");
  });

  it("hides 5xx AppError details", async () => {
    const res = await request(appThatThrows(AppError.internal("secret detail"))).get("/boom");
    expect(res.status).toBe(500);
    expect(res.body.error.code).toBe("INTERNAL");
    expect(res.body.error.message).toBe("Internal server error");
  });

  it("maps unknown errors to a generic 500", async () => {
    const res = await request(appThatThrows(new Error("anything"))).get("/boom");
    expect(res.status).toBe(500);
    expect(res.body.error.code).toBe("INTERNAL");
    expect(res.body.error.message).toBe("Internal server error");
  });
});
