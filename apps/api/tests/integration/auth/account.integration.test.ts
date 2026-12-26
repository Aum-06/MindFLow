import { randomUUID } from "node:crypto";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import express from "express";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createDatabase } from "@mindflow/database";
import { createAuthRouter } from "../../../src/modules/auth/routes/auth-router.js";
import { hashPassword } from "../../../src/modules/auth/security/passwords.js";
import { changeAccountStatus } from "../../../src/modules/auth/services/account-status.js";
import { createSessionStore } from "../../../src/modules/auth/repositories/session-store.js";

const url = process.env.TEST_DATABASE_URL;
const db = url ? createDatabase(url) : undefined;
(url ? describe : describe.skip)("account lifecycle with PostgreSQL", () => {
  const database = db!;
  const email = `s06-${randomUUID()}@example.test`;
  const password = "a long test passphrase";
  const origin = "http://localhost:5173";
  let app: express.Express;
  let userId: string;
  const post = (path: string) =>
    request(app).post(`/api/auth/${path}`).set("Origin", origin).set("X-MindFlow-Request", "1");
  const cookie = (headers: string[]) => headers.map((entry) => entry.split(";")[0]).join("; ");
  beforeAll(async () => {
    app = express();
    app.use(express.json());
    const hash = await hashPassword(password);
    const user = await database.user.create({ data: { email, passwordHash: hash } });
    userId = user.id;
    app.use(
      "/api/auth",
      createAuthRouter({
        database,
        tokens: {
          key: new TextEncoder().encode("integration-only-key-at-least-32-bytes"),
          issuer: "test",
          audience: "test",
        },
        origins: [origin],
        secureCookies: false,
        dummyHash: hash,
      }),
    );
  });
  afterAll(async () => {
    if (userId) {
      await database.accountLifecycleEvent.deleteMany({ where: { targetId: userId } });
      await database.session.deleteMany({ where: { userId } });
      await database.user.delete({ where: { id: userId } });
    }
    await database.$disconnect();
  });
  it("updates only the theme for an authenticated active session", async () => {
    const session = cookie(
      (await post("login").send({ email, password })).headers["set-cookie"] as unknown as string[],
    );
    const before = await database.user.findUniqueOrThrow({ where: { id: userId } });
    expect(
      (await request(app).get("/api/auth/profile").set("Cookie", session)).headers[
        "x-mindflow-user"
      ],
    ).toBe(userId);
    expect((await post("theme").send({ theme: "dark" })).status).toBe(401);
    expect((await post("theme").set("Cookie", session).send({ theme: "invalid" })).status).toBe(
      400,
    );
    expect(
      (await request(app).post("/api/auth/theme").set("Cookie", session).send({ theme: "dark" }))
        .status,
    ).toBe(403);
    expect(
      (
        await request(app)
          .post("/api/auth/theme")
          .set("Origin", "https://untrusted.test")
          .set("X-MindFlow-Request", "1")
          .set("Cookie", session)
          .send({ theme: "dark" })
      ).status,
    ).toBe(403);
    expect(
      (
        await request(app)
          .post("/api/auth/theme")
          .set("Origin", origin)
          .set("Cookie", session)
          .send({ theme: "dark" })
      ).status,
    ).toBe(403);
    expect(
      (await post("theme").set("Cookie", session).send({ theme: "dark", timezone: "UTC" })).status,
    ).toBe(400);
    expect((await post("theme").set("Cookie", session).send({ theme: "dark" })).status).toBe(200);
    const after = await database.user.findUniqueOrThrow({ where: { id: userId } });
    expect(after.theme).toBe("dark");
    expect(after.displayName).toBe(before.displayName);
    expect(after.timezone).toBe(before.timezone);
    await database.session.updateMany({ where: { userId }, data: { revokedAt: new Date() } });
    expect((await post("theme").set("Cookie", session).send({ theme: "light" })).status).toBe(401);
    await database.session.deleteMany({ where: { userId } });
    await database.user.update({ where: { id: userId }, data: { theme: "system" } });
  });
  it("validates and persists profile, revokes other sessions, and processes deletion", async () => {
    const first = cookie(
      (await post("login").send({ email, password })).headers["set-cookie"] as unknown as string[],
    );
    const second = cookie(
      (await post("login").send({ email, password })).headers["set-cookie"] as unknown as string[],
    );
    expect((await request(app).get("/api/auth/profile")).status).toBe(401);
    expect((await request(app).get("/api/auth/theme")).status).toBe(401);
    const refreshOnly = second.split("; ").find((part) => part.startsWith("mindflow_refresh="))!;
    expect((await request(app).get("/api/auth/theme").set("Cookie", refreshOnly)).body).toEqual({
      theme: "system",
    });
    expect(
      (
        await request(app)
          .get("/api/auth/theme")
          .set("Cookie", refreshOnly.replace("mindflow_refresh=", "mindflow_access="))
      ).status,
    ).toBe(401);
    await database.session.updateMany({
      where: { userId },
      data: { expiresAt: new Date(Date.now() - 1000) },
    });
    expect((await request(app).get("/api/auth/theme").set("Cookie", refreshOnly)).status).toBe(401);
    expect(
      (await post("deletion").set("Cookie", first).send({ password, confirm: true })).status,
    ).toBe(401);
    const expiredUser = await database.user.findUniqueOrThrow({ where: { id: userId } });
    expect(expiredUser.status).toBe("active");
    expect(expiredUser.deletionRequestedAt).toBeNull();
    expect(await database.session.count({ where: { userId, revokedAt: { not: null } } })).toBe(0);
    await database.session.updateMany({
      where: { userId },
      data: { expiresAt: new Date(Date.now() + 86400000) },
    });
    const values = { displayName: "Alex", theme: "dark", timezone: "Asia/Kolkata" };
    expect(
      (
        await post("profile")
          .set("Cookie", first)
          .send({ ...values, displayName: null })
      ).status,
    ).toBe(200);
    expect(
      (await database.user.findUniqueOrThrow({ where: { id: userId } })).displayName,
    ).toBeNull();
    expect(
      (
        await post("profile")
          .set("Cookie", first)
          .send({ ...values, timezone: "bad zone" })
      ).status,
    ).toBe(400);
    expect(
      (
        await post("profile")
          .set("Cookie", first)
          .send({ ...values, email: "other@example.test" })
      ).status,
    ).toBe(400);
    expect((await post("profile").set("Cookie", first).send(values)).status).toBe(200);
    expect((await request(app).get("/api/auth/profile").set("Cookie", second)).body).toMatchObject(
      values,
    );
    expect(
      (
        await post("profile")
          .set("Cookie", first)
          .send({ ...values, displayName: "Unsaved", timezone: "bad zone" })
      ).status,
    ).toBe(400);
    expect((await request(app).get("/api/auth/profile").set("Cookie", second)).body).toMatchObject(
      values,
    );
    expect((await post("sessions/others").set("Cookie", first).send({})).status).toBe(200);
    expect((await post("sessions/others").set("Cookie", first).send({})).status).toBe(200);
    expect((await request(app).get("/api/auth/profile").set("Cookie", first)).status).toBe(200);
    expect((await request(app).get("/api/auth/profile").set("Cookie", second)).status).toBe(401);
    expect((await post("refresh").set("Cookie", second).send({})).status).toBe(401);
    expect((await request(app).get("/api/auth/theme").set("Cookie", refreshOnly)).status).toBe(401);
    expect(
      (await post("deletion").set("Cookie", first).send({ password: "wrong", confirm: true }))
        .status,
    ).toBe(401);
    expect(
      (await post("deletion").set("Cookie", first).send({ password, confirm: false })).status,
    ).toBe(400);
    expect(
      (
        await request(app)
          .post("/api/auth/deletion")
          .set("Cookie", first)
          .send({ password, confirm: true })
      ).status,
    ).toBe(403);
    expect((await database.user.findUniqueOrThrow({ where: { id: userId } })).status).toBe(
      "active",
    );
    const failingDatabase = new Proxy(database, {
      get(target, property, receiver) {
        if (property === "$transaction")
          return (callback: (tx: unknown) => Promise<unknown>) =>
            target.$transaction((tx) =>
              callback(
                new Proxy(tx, {
                  get(transaction, name, txReceiver) {
                    if (name === "accountLifecycleEvent")
                      return {
                        create: () => {
                          throw new Error("audit unavailable");
                        },
                      };
                    return Reflect.get(transaction, name, txReceiver);
                  },
                }),
              ),
            );
        return Reflect.get(target, property, receiver);
      },
    });
    const failingApp = express();
    failingApp.use(express.json());
    failingApp.use(
      "/api/auth",
      createAuthRouter({
        database: failingDatabase,
        tokens: {
          key: new TextEncoder().encode("integration-only-key-at-least-32-bytes"),
          issuer: "test",
          audience: "test",
        },
        origins: [origin],
        secureCookies: false,
        dummyHash: await hashPassword(password),
      }),
    );
    expect(
      (
        await request(failingApp)
          .post("/api/auth/deletion")
          .set("Origin", origin)
          .set("X-MindFlow-Request", "1")
          .set("Cookie", first)
          .send({ password, confirm: true })
      ).status,
    ).toBe(500);
    const afterFailure = await database.user.findUniqueOrThrow({ where: { id: userId } });
    expect(afterFailure.status).toBe("active");
    expect(afterFailure.deletionRequestedAt).toBeNull();
    expect((await request(app).get("/api/auth/profile").set("Cookie", first)).status).toBe(200);
    expect(
      await database.accountLifecycleEvent.count({
        where: { targetId: userId, action: "deletion_requested" },
      }),
    ).toBe(0);
    expect(
      (await post("deletion").set("Cookie", first).send({ password, confirm: true })).status,
    ).toBe(200);
    const deletedUser = await database.user.findUniqueOrThrow({ where: { id: userId } });
    expect(deletedUser.status).toBe("deletion_requested");
    expect(deletedUser.deletionRequestedAt).toBeInstanceOf(Date);
    expect(await database.session.count({ where: { userId, revokedAt: null } })).toBe(0);
    expect(
      await database.accountLifecycleEvent.count({
        where: { targetId: userId, action: "deletion_requested" },
      }),
    ).toBe(1);
    expect((await post("login").send({ email, password })).status).toBe(401);
    expect(await changeAccountStatus(database, userId, "restore", "operator")).toBe(false);
  }, 120_000);
  it("suspends and restores only once and revokes the old session", async () => {
    await database.user.update({
      where: { id: userId },
      data: { status: "active", deletionRequestedAt: null },
    });
    const first = cookie(
      (await post("login").send({ email, password })).headers["set-cookie"] as unknown as string[],
    );
    expect(await changeAccountStatus(database, userId, "suspend", "operator")).toBe(true);
    expect((await request(app).get("/api/auth/theme").set("Cookie", first)).status).toBe(401);
    expect(await changeAccountStatus(database, userId, "suspend", "operator")).toBe(false);
    expect((await post("login").send({ email, password })).status).toBe(401);
    expect(await changeAccountStatus(database, userId, "restore", "operator")).toBe(true);
    expect(await changeAccountStatus(database, userId, "restore", "operator")).toBe(false);
    expect((await request(app).get("/api/auth/profile").set("Cookie", first)).status).toBe(401);
    expect(
      await database.accountLifecycleEvent.count({
        where: { targetId: userId, action: { in: ["suspend", "restore"] } },
      }),
    ).toBe(2);
  }, 120_000);
  it("rejects a stale login after suspend and restore and rolls back failed auditing", async () => {
    const initial = await database.user.findUniqueOrThrow({ where: { id: userId } });
    expect(await changeAccountStatus(database, userId, "suspend", "operator")).toBe(true);
    expect(await changeAccountStatus(database, userId, "restore", "operator")).toBe(true);
    expect(
      await createSessionStore(database).create(
        userId,
        new Date(Date.now() + 60000),
        initial.lifecycleVersion,
      ),
    ).toBeNull();
    const failingDatabase = new Proxy(database, {
      get(target, property, receiver) {
        if (property === "$transaction")
          return (callback: (tx: unknown) => Promise<unknown>) =>
            target.$transaction((tx) =>
              callback(
                new Proxy(tx, {
                  get(transaction, name, txReceiver) {
                    if (name === "accountLifecycleEvent")
                      return {
                        create: () => {
                          throw new Error("audit unavailable");
                        },
                      };
                    return Reflect.get(transaction, name, txReceiver);
                  },
                }),
              ),
            );
        return Reflect.get(target, property, receiver);
      },
    });
    await expect(
      changeAccountStatus(failingDatabase, userId, "suspend", "operator"),
    ).rejects.toThrow("audit unavailable");
    expect((await database.user.findUniqueOrThrow({ where: { id: userId } })).status).toBe(
      "active",
    );
  });
  it("keeps another account and its session untouched", async () => {
    const otherEmail = `s06-other-${randomUUID()}@example.test`;
    const other = await database.user.create({
      data: { email: otherEmail, passwordHash: await hashPassword(password) },
    });
    try {
      const otherCookie = cookie(
        (await post("login").send({ email: otherEmail, password })).headers[
          "set-cookie"
        ] as unknown as string[],
      );
      const ownCookie = cookie(
        (await post("login").send({ email, password })).headers[
          "set-cookie"
        ] as unknown as string[],
      );
      expect(
        (
          await post("profile")
            .set("Cookie", ownCookie)
            .send({ displayName: "Owner", theme: "light", timezone: "UTC", userId: other.id })
        ).status,
      ).toBe(400);
      expect((await post("sessions/others").set("Cookie", ownCookie).send({})).status).toBe(200);
      expect(
        (await request(app).get("/api/auth/profile").set("Cookie", otherCookie)).body.email,
      ).toBe(otherEmail);
      expect(
        (await database.user.findUniqueOrThrow({ where: { id: other.id } })).displayName,
      ).toBeNull();
    } finally {
      await database.session.deleteMany({ where: { userId: other.id } });
      await database.user.delete({ where: { id: other.id } });
    }
  }, 120_000);
  it("serializes session creation behind a lifecycle update", async () => {
    const initial = await database.user.findUniqueOrThrow({ where: { id: userId } });
    let locked!: () => void;
    const lockReady = new Promise<void>((resolve) => {
      locked = resolve;
    });
    let release!: () => void;
    const continueUpdate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const change = database.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${userId}::uuid FOR UPDATE`;
      locked();
      await continueUpdate;
      await tx.user.update({ where: { id: userId }, data: { lifecycleVersion: { increment: 1 } } });
    });
    await lockReady;
    const login = createSessionStore(database).create(
      userId,
      new Date(Date.now() + 60000),
      initial.lifecycleVersion,
    );
    release();
    await change;
    expect(await login).toBeNull();
  }, 120_000);
  it("denies the internal command when database privileges are absent", async () => {
    const role = `s06_${randomUUID().replaceAll("-", "")}`;
    await database.$executeRawUnsafe(
      `CREATE ROLE "${role}" LOGIN PASSWORD 'isolated-test-password'`,
    );
    try {
      const restricted = new URL(url!);
      restricted.username = role;
      restricted.password = "isolated-test-password";
      const restrictedDb = createDatabase(restricted.toString());
      try {
        const rows = await restrictedDb.$queryRaw<{ current_user: string }[]>`SELECT current_user`;
        expect(rows[0]?.current_user).toBe(role);
      } finally {
        await restrictedDb.$disconnect();
      }
      const beforeUser = await database.user.findUniqueOrThrow({ where: { id: userId } });
      const beforeSessions = await database.session.count({ where: { userId, revokedAt: null } });
      const beforeAudit = await database.accountLifecycleEvent.count({
        where: { targetId: userId },
      });
      await expect(
        promisify(execFile)(
          process.execPath,
          ["--import", "tsx", "src/commands/account-status.ts", "suspend", userId, "test-operator"],
          {
            env: { ...process.env, DATABASE_URL: restricted.toString() },
          },
        ),
      ).rejects.toMatchObject({ stderr: expect.stringMatching(/permission denied|42501/i) });
      expect(await database.user.findUniqueOrThrow({ where: { id: userId } })).toEqual(beforeUser);
      expect(await database.session.count({ where: { userId, revokedAt: null } })).toBe(
        beforeSessions,
      );
      expect(await database.accountLifecycleEvent.count({ where: { targetId: userId } })).toBe(
        beforeAudit,
      );
    } finally {
      await database.$executeRawUnsafe(`DROP ROLE "${role}"`);
    }
  }, 120_000);
});
