import express from "express";
import request from "supertest";
import { describe, expect, it, vi } from "vitest";
import type { createDatabase } from "@mindflow/database";
import { createAuthRouter } from "../../../src/modules/auth/routes/auth-router.js";
import { issueToken } from "../../../src/modules/auth/security/tokens.js";
import { hashPassword } from "../../../src/modules/auth/security/passwords.js";

const tokens = {
  key: new TextEncoder().encode("test-key-which-is-at-least-32-bytes"),
  issuer: "test",
  audience: "test",
};
const claims = { userId: "user-1", sessionId: "session-1" };
function appWithCount(count: number) {
  const database = {
    session: { count: vi.fn().mockResolvedValue(count) },
    user: { findUnique: vi.fn().mockResolvedValue({ email: "test@example.com" }) },
  } as unknown as ReturnType<typeof createDatabase>;
  const app = express();
  app.use(express.json());
  app.use(
    "/api/auth",
    createAuthRouter({
      database,
      tokens,
      origins: ["http://localhost:5173"],
      secureCookies: false,
      dummyHash: "unused",
    }),
  );
  return app;
}
describe("authentication request boundary", () => {
  it("rejects mutation requests without an approved origin and custom header", async () => {
    const app = appWithCount(1);
    expect((await request(app).post("/api/auth/logout")).status).toBe(403);
    expect(
      (
        await request(app)
          .post("/api/auth/logout")
          .set("Origin", "http://evil.test")
          .set("X-MindFlow-Request", "1")
      ).status,
    ).toBe(403);
  });
  it("requires an active database session even for a valid access JWT", async () => {
    const token = await issueToken(tokens, "access", claims, new Date(Date.now() + 60_000));
    expect(
      (await request(appWithCount(1)).get("/api/auth/me").set("Cookie", `mindflow_access=${token}`))
        .status,
    ).toBe(200);
    expect(
      (await request(appWithCount(0)).get("/api/auth/me").set("Cookie", `mindflow_access=${token}`))
        .status,
    ).toBe(401);
  });
  it("throttles repeated failures by normalized account without blocking another account", async () => {
    const database = {
      user: { findUnique: vi.fn().mockResolvedValue(null) },
    } as unknown as ReturnType<typeof createDatabase>;
    const app = express();
    app.use(express.json());
    app.use(
      "/api/auth",
      createAuthRouter({
        database,
        tokens,
        origins: ["http://localhost:5173"],
        secureCookies: false,
        dummyHash: await hashPassword("a dummy test passphrase"),
      }),
    );
    const attempt = (email: string) =>
      request(app)
        .post("/api/auth/login")
        .set("Origin", "http://localhost:5173")
        .set("X-MindFlow-Request", "1")
        .send({ email, password: "incorrect password" });
    for (let i = 0; i < 10; i++)
      expect((await attempt(i % 2 ? "TEST@example.test" : "test@example.test")).status).toBe(401);
    expect((await attempt("test@example.test")).status).toBe(429);
    expect((await attempt("other@example.test")).status).toBe(401);
  }, 30000);
  it("limits repeated requests from one IP", async () => {
    const app = appWithCount(0);
    const post = () =>
      request(app)
        .post("/api/auth/register")
        .set("Origin", "http://localhost:5173")
        .set("X-MindFlow-Request", "1")
        .send({});
    for (let i = 0; i < 30; i++) expect((await post()).status).toBe(400);
    expect((await post()).status).toBe(429);
  });

  it("fails protected access when the database check fails", async () => {
    const database = {
      session: { count: vi.fn().mockRejectedValue(new Error("database unavailable")) },
    } as unknown as ReturnType<typeof createDatabase>;
    const app = express();
    app.use(express.json());
    app.use(
      "/api/auth",
      createAuthRouter({
        database,
        tokens,
        origins: ["http://localhost:5173"],
        secureCookies: false,
        dummyHash: "unused",
      }),
    );
    app.use(
      (
        _error: unknown,
        _req: express.Request,
        res: express.Response,
        _next: express.NextFunction,
      ) => {
        res.status(503).end();
      },
    );
    const token = await issueToken(tokens, "access", claims, new Date(Date.now() + 60_000));
    expect(
      (await request(app).get("/api/auth/me").set("Cookie", `mindflow_access=${token}`)).status,
    ).toBe(503);
  });
});
