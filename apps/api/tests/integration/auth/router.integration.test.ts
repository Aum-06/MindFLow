import { randomUUID } from "node:crypto";
import express from "express";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createDatabase } from "@mindflow/database";
import { createAuthRouter } from "../../../src/modules/auth/routes/auth-router.js";
import { hashPassword } from "../../../src/modules/auth/security/passwords.js";

const databaseUrl = process.env.TEST_DATABASE_URL;
const database = databaseUrl ? createDatabase(databaseUrl) : undefined;
const run = databaseUrl ? describe : describe.skip;
run("authentication with PostgreSQL", () => {
  const db = database!;
  const email = `s02-${randomUUID()}@example.test`;
  const password = "a long test passphrase";
  const origin = "http://localhost:5173";
  let app: express.Express;

  beforeAll(async () => {
    app = express();
    app.use(express.json());
    app.use(
      "/api/auth",
      createAuthRouter({
        database: db,
        tokens: {
          key: new TextEncoder().encode("integration-only-key-at-least-32-bytes"),
          issuer: "test",
          audience: "test",
        },
        origins: [origin],
        secureCookies: false,
        dummyHash: await hashPassword("a dummy test passphrase"),
      }),
    );
  });
  afterAll(async () => {
    const user = await db.user.findUnique({ where: { emailNormalized: email } });
    if (user) {
      await db.session.deleteMany({ where: { userId: user.id } });
      await db.user.delete({ where: { id: user.id } });
    }
    await db.$disconnect();
  }, 60_000);

  it("registers, authenticates, refreshes and revokes a session", async () => {
    const post = (path: string) =>
      request(app).post(`/api/auth/${path}`).set("Origin", origin).set("X-MindFlow-Request", "1");
    expect((await post("register").send({ email, password: "short" })).status).toBe(400);
    expect((await post("register").send({ email, password, displayName: "   " })).status).toBe(400);
    const registration = await post("register").send({
      email,
      password,
      displayName: "  Alex Example  ",
    });
    const duplicate = await post("register").send({
      email: email.toUpperCase(),
      password,
      displayName: "Other Name",
    });
    expect(registration.status).toBe(202);
    expect(duplicate.status).toBe(registration.status);
    expect(duplicate.body).toEqual(registration.body);
    expect(
      (await db.user.findUniqueOrThrow({ where: { emailNormalized: email } })).displayName,
    ).toBe("Alex Example");
    const wrong = await post("login").send({ email, password: "an incorrect password" });
    const missing = await post("login").send({
      email: `missing-${email}`,
      password: "an incorrect password",
    });
    expect(wrong.status).toBe(401);
    expect(missing.status).toBe(wrong.status);
    expect(missing.body).toEqual(wrong.body);
    const login = await post("login").send({ email, password });
    expect(login.status).toBe(200);
    const cookies = login.headers["set-cookie"] as unknown as string[];
    expect(cookies).toHaveLength(2);
    const cookie = cookies.map((entry) => entry.split(";")[0]).join("; ");
    expect((await request(app).get("/api/auth/me").set("Cookie", cookie)).status).toBe(200);
    expect((await post("refresh").set("Cookie", cookie).send({})).status).toBe(200);
    expect((await post("logout").set("Cookie", cookie).send({})).status).toBe(200);
    expect((await request(app).get("/api/auth/me").set("Cookie", cookie)).status).toBe(401);
    expect((await post("refresh").set("Cookie", cookie).send({})).status).toBe(401);
    const secondLogin = await post("login").send({ email, password });
    expect(secondLogin.status).toBe(200);
    const secondCookies = secondLogin.headers["set-cookie"] as unknown as string[];
    expect(
      secondCookies.every((value) => /HttpOnly/i.test(value) && /SameSite=Lax/i.test(value)),
    ).toBe(true);
    const secondCookie = secondCookies.map((entry) => entry.split(";")[0]).join("; ");
    const user = await db.user.findUniqueOrThrow({
      where: { emailNormalized: email },
      select: { id: true },
    });
    await db.session.updateMany({
      where: { userId: user.id, revokedAt: null },
      data: { expiresAt: new Date(Date.now() - 1000) },
    });
    expect((await request(app).get("/api/auth/me").set("Cookie", secondCookie)).status).toBe(401);
    expect((await post("refresh").set("Cookie", secondCookie).send({})).status).toBe(401);
  }, 120_000);
});
