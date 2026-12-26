import express from "express";
import request from "supertest";
import { describe, expect, it, vi } from "vitest";
import type { createDatabase } from "@mindflow/database";
import { createAuthRouter } from "../../../src/modules/auth/routes/auth-router.js";
import { hashPassword } from "../../../src/modules/auth/security/passwords.js";
import { issueToken } from "../../../src/modules/auth/security/tokens.js";

const origin = "http://localhost:5173";
const tokens = {
  key: new TextEncoder().encode("test-key-which-is-at-least-32-bytes"),
  issuer: "test",
  audience: "test",
};

describe("authentication flows without a database connection", () => {
  it("does not pass submitted account data from database errors to the error handler", async () => {
    const database = {
      user: { create: vi.fn().mockRejectedValue(new Error("private name and hash")) },
    } as unknown as ReturnType<typeof createDatabase>;
    const app = express();
    app.use(express.json());
    app.use(
      "/api/auth",
      createAuthRouter({
        database,
        tokens,
        origins: [origin],
        secureCookies: false,
        dummyHash: "unused",
      }),
    );
    app.use(
      (error: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) =>
        res.status(500).json({ message: error.message }),
    );
    const result = await request(app)
      .post("/api/auth/register")
      .set("Origin", origin)
      .set("X-MindFlow-Request", "1")
      .send({
        email: "test@example.test",
        password: "a long test password",
        displayName: "private name",
      });
    expect(result.status).toBe(500);
    expect(result.body.message).toBe("Authentication operation failed");
  });
  it("handles registration, sign-in, refresh and revocation", async () => {
    const hash = await hashPassword("a secure test passphrase");
    let active = true;
    const lifecycleVersion = 0;
    const mock = {
      user: {
        create: vi.fn().mockResolvedValueOnce({}).mockRejectedValueOnce({ code: "P2002" }),
        findUnique: vi.fn().mockImplementation(({ where }: { where: { id?: string } }) =>
          where.id
            ? { email: "person@example.test", status: "active", lifecycleVersion }
            : {
                id: "user-1",
                email: "person@example.test",
                passwordHash: hash,
                status: "active",
                lifecycleVersion,
              },
        ),
      },
      session: {
        create: vi.fn().mockResolvedValue({ id: "session-1", userId: "user-1" }),
        count: vi.fn().mockImplementation(() => Number(active)),
        findUnique: vi.fn().mockResolvedValue({ expiresAt: new Date(Date.now() + 60_000) }),
        updateMany: vi.fn().mockImplementation(() => {
          active = false;
          return { count: 1 };
        }),
      },
    };
    const database = {
      ...mock,
      $transaction: (fn: (tx: unknown) => unknown) => fn({ ...mock, $queryRaw: vi.fn() }),
    } as unknown as ReturnType<typeof createDatabase>;
    const app = express();
    app.use(express.json());
    app.use(
      "/api/auth",
      createAuthRouter({
        database,
        tokens,
        origins: [origin],
        secureCookies: false,
        dummyHash: hash,
      }),
    );
    const post = (route: string) =>
      request(app).post(`/api/auth/${route}`).set("Origin", origin).set("X-MindFlow-Request", "1");
    const credentials = { email: "person@example.test", password: "a secure test passphrase" };
    expect((await post("register").send(credentials)).status).toBe(202);
    expect((await post("register").send(credentials)).status).toBe(202);
    expect((await post("register").send({ ...credentials, password: "short" })).status).toBe(400);
    expect(
      (await post("login").send({ ...credentials, password: "incorrect password" })).status,
    ).toBe(401);
    const login = await post("login").send(credentials);
    expect(login.status).toBe(200);
    const cookies = login.headers["set-cookie"] as unknown as string[];
    expect(cookies).toHaveLength(2);
    expect((await request(app).get("/api/auth/me").set("Cookie", cookies)).status).toBe(200);
    expect((await post("refresh").set("Cookie", cookies).send({})).status).toBe(200);
    expect((await post("logout").set("Cookie", cookies).send({})).status).toBe(200);
    expect((await request(app).get("/api/auth/me").set("Cookie", cookies)).status).toBe(401);
    expect((await post("refresh").set("Cookie", cookies).send({})).status).toBe(401);
    expect((await post("logout").set("Cookie", cookies).send({})).status).toBe(401);
  }, 30000);

  it("denies invalid and wrong-type cookies", async () => {
    const database = { session: { count: vi.fn().mockResolvedValue(1) } } as unknown as ReturnType<
      typeof createDatabase
    >;
    const app = express();
    app.use(express.json());
    app.use(
      "/api/auth",
      createAuthRouter({
        database,
        tokens,
        origins: [origin],
        secureCookies: false,
        dummyHash: "unused",
      }),
    );
    const refresh = await issueToken(
      tokens,
      "refresh",
      { userId: "user-1", sessionId: "session-1" },
      new Date(Date.now() + 60_000),
    );
    expect(
      (await request(app).get("/api/auth/me").set("Cookie", `mindflow_access=${refresh}`)).status,
    ).toBe(401);
    expect(
      (await request(app).get("/api/auth/me").set("Cookie", "mindflow_access=invalid")).status,
    ).toBe(401);
  });
});
