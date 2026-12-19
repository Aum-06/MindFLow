import { describe, expect, it } from "vitest";
import request from "supertest";
import { createSilentLogger } from "@mindflow/observability";
import { createApp } from "./app.js";

const silentLogger = createSilentLogger();

function buildApp(checkDatabase?: () => Promise<void>) {
  return createApp({
    logger: silentLogger,
    corsOrigins: ["http://localhost:5173"],
    checkDatabase,
  });
}

describe("health endpoints", () => {
  it("GET /health returns ok", async () => {
    const res = await request(buildApp()).get("/health");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: "ok" });
    expect(res.headers["x-request-id"]).toBeDefined();
  });

  it("GET /ready reports ready when the database is reachable", async () => {
    const res = await request(buildApp(async () => {})).get("/ready");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: "ready", dependencies: { database: "up" } });
  });

  it("GET /ready reports 503 when the database is down", async () => {
    const res = await request(
      buildApp(async () => {
        throw new Error("connection refused");
      }),
    ).get("/ready");
    expect(res.status).toBe(503);
    expect(res.body).toEqual({ status: "not_ready", dependencies: { database: "down" } });
  });
});

describe("security and error handling", () => {
  it("sets security headers", async () => {
    const res = await request(buildApp()).get("/health");
    expect(res.headers["x-content-type-options"]).toBe("nosniff");
    expect(res.headers["x-powered-by"]).toBeUndefined();
  });

  it("rejects disallowed CORS origins", async () => {
    const res = await request(buildApp()).get("/health").set("Origin", "http://evil.example");
    expect(res.headers["access-control-allow-origin"]).toBeUndefined();
  });

  it("allows configured CORS origins", async () => {
    const res = await request(buildApp()).get("/health").set("Origin", "http://localhost:5173");
    expect(res.headers["access-control-allow-origin"]).toBe("http://localhost:5173");
  });

  it("returns a consistent error shape for unknown routes", async () => {
    const res = await request(buildApp()).get("/does-not-exist");
    expect(res.status).toBe(404);
    expect(res.body.error).toBeDefined();
    expect(res.body.error.code).toBeDefined();
  });
});
