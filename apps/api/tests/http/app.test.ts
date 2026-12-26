import { describe, expect, it } from "vitest";
import request from "supertest";
import { createSilentLogger } from "@mindflow/observability";
import { createApp } from "../../src/app/create-app.js";

const silentLogger = createSilentLogger();

function buildApp(checkDatabase: () => Promise<void> = async () => {}) {
  return createApp({ logger: silentLogger, corsOrigins: ["http://localhost:5173"], checkDatabase });
}

describe("health endpoints", () => {
  it("GET /health returns ok", async () => {
    const res = await request(buildApp()).get("/health");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: "ok" });
    expect(res.headers["x-request-id"]).toBeDefined();
  });

  it("GET /ready reports readiness", async () => {
    const res = await request(buildApp()).get("/ready");
    expect(res.status).toBe(200);
    expect(res.body.status).toBe("ready");
  });

  it("reports database failure without exposing details and keeps liveness independent", async () => {
    const app = buildApp(async () => {
      throw new Error("secret connection detail");
    });
    const res = await request(app).get("/ready");
    expect(res.status).toBe(503);
    expect(res.body).toEqual({ status: "not_ready", dependencies: { database: "down" } });
    expect(JSON.stringify(res.body)).not.toContain("secret");
    expect((await request(app).get("/health")).status).toBe(200);
  });

  it("keeps readiness and application rate limits separate", async () => {
    const app = buildApp();
    for (let count = 0; count < 120; count++) {
      expect((await request(app).get("/ready")).status).toBe(200);
    }
    expect((await request(app).get("/ready")).status).toBe(429);
    expect((await request(app).get("/does-not-exist")).status).toBe(404);
  });
});

describe("security and error handling", () => {
  it("rejects malformed JSON without reflecting its contents", async () => {
    const res = await request(buildApp())
      .post("/api/workspaces")
      .set("Content-Type", "application/json")
      .send('{"name":"private text"');
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("BAD_REQUEST");
    expect(JSON.stringify(res.body)).not.toContain("private text");
  });

  it("rejects oversized JSON safely", async () => {
    const res = await request(buildApp())
      .post("/api/workspaces")
      .send({ name: "x".repeat(1_050_000) });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("BAD_REQUEST");
  });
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
