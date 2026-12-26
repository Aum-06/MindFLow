import { randomUUID } from "node:crypto";
import express from "express";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createDatabase } from "@mindflow/database";
import { createWorkspaceRouter } from "../../../src/modules/workspace/routes/workspace-router.js";
import { issueToken } from "../../../src/modules/auth/security/tokens.js";
import { authorizeWorkspace } from "../../../src/modules/workspace/repositories/workspace-access.js";

const url = process.env.TEST_DATABASE_URL;
const db = url ? createDatabase(url) : undefined;
(url ? describe : describe.skip)("workspace API with PostgreSQL", () => {
  const database = db!;
  const origin = "http://localhost:5173";
  const tokens = {
    key: new TextEncoder().encode("integration-only-key-at-least-32-bytes"),
    issuer: "test",
    audience: "test",
  };
  const users = [randomUUID(), randomUUID(), randomUUID(), randomUUID(), randomUUID()];
  const sessions = users.map(() => randomUUID());
  const cookies: string[] = [];
  const app = express();
  let workspaceId = "";
  const write = () =>
    request(app).post("/api/workspaces").set("Origin", origin).set("X-MindFlow-Request", "1");
  beforeAll(async () => {
    app.use(express.json());
    app.use(
      "/api/workspaces",
      createWorkspaceRouter({
        database,
        tokens,
        origins: [origin],
        secureCookies: false,
        dummyHash: "unused",
      }),
    );
    for (let i = 0; i < users.length; i++) {
      await database.user.create({ data: { id: users[i]!, email: `${users[i]}@example.test` } });
      await database.session.create({
        data: {
          id: sessions[i]!,
          userId: users[i]!,
          lastActivityAt: new Date(),
          expiresAt: new Date(Date.now() + 3600000),
        },
      });
      cookies.push(
        `mindflow_access=${await issueToken(tokens, "access", { userId: users[i]!, sessionId: sessions[i]! }, new Date(Date.now() + 3600000))}`,
      );
    }
  });
  afterAll(async () => {
    await database.workspace.deleteMany({ where: { ownerId: { in: users } } });
    await database.session.deleteMany({ where: { userId: { in: users } } });
    await database.user.deleteMany({ where: { id: { in: users } } });
    await database.$disconnect();
  });
  it("serializes competing first-workspace requests and rejects later retries", async () => {
    expect(
      (
        await request(app)
          .post("/api/workspaces/first")
          .set("Origin", origin)
          .set("X-MindFlow-Request", "1")
          .send({ name: "First" })
      ).status,
    ).toBe(401);
    expect(
      (
        await request(app)
          .post("/api/workspaces/first")
          .set("Cookie", cookies[4]!)
          .send({ name: "First" })
      ).status,
    ).toBe(403);
    const first = () =>
      request(app)
        .post("/api/workspaces/first")
        .set("Origin", origin)
        .set("X-MindFlow-Request", "1")
        .set("Cookie", cookies[4]!);
    const responses = await Promise.all([
      first().send({ name: "First" }),
      first().send({ name: "First" }),
    ]);
    expect(responses.map((response) => response.status).sort()).toEqual([201, 409]);
    expect((await first().send({ name: "Another retry" })).status).toBe(409);
    for (const path of ["/api/workspaces/first/", "/api/workspaces/FIRST"]) {
      expect(
        (
          await request(app)
            .post(path)
            .set("Origin", origin)
            .set("X-MindFlow-Request", "1")
            .set("Cookie", cookies[4]!)
            .send({ name: "Alternate path retry" })
        ).status,
      ).toBe(409);
    }
    expect(await database.workspace.count({ where: { ownerId: users[4]! } })).toBe(1);
    await database.workspace.deleteMany({ where: { ownerId: users[4]! } });
  }, 60000);
  it("rejects a retry when the first creation is still uncommitted", async () => {
    let release!: () => void;
    let inserted!: () => void;
    const held = new Promise<void>((resolve) => {
      release = resolve;
    });
    const ready = new Promise<void>((resolve) => {
      inserted = resolve;
    });
    let holdOnce = true;
    const controlledDatabase = new Proxy(database, {
      get(target, property, receiver) {
        if (property === "$transaction")
          return (callback: (tx: unknown) => Promise<unknown>) =>
            target.$transaction((tx) =>
              callback(
                new Proxy(tx, {
                  get(transaction, name, txReceiver) {
                    if (name === "workspaceMembership")
                      return new Proxy(transaction.workspaceMembership, {
                        get(membership, action, memberReceiver) {
                          if (action === "create")
                            return async (...args: Parameters<typeof membership.create>) => {
                              const created = await membership.create(...args);
                              if (holdOnce) {
                                holdOnce = false;
                                inserted();
                                await held;
                              }
                              return created;
                            };
                          return Reflect.get(membership, action, memberReceiver);
                        },
                      });
                    return Reflect.get(transaction, name, txReceiver);
                  },
                }),
              ),
            );
        return Reflect.get(target, property, receiver);
      },
    });
    const controlledApp = express();
    controlledApp.use(express.json());
    controlledApp.use(
      "/api/workspaces",
      createWorkspaceRouter({
        database: controlledDatabase,
        tokens,
        origins: [origin],
        secureCookies: false,
        dummyHash: "unused",
      }),
    );
    const first = () =>
      request(controlledApp)
        .post("/api/workspaces/first")
        .set("Origin", origin)
        .set("X-MindFlow-Request", "1")
        .set("Cookie", cookies[4]!)
        .send({ name: "First" });
    const original = first().then((response) => response);
    try {
      await ready;
      expect(
        (await request(controlledApp).get("/api/workspaces").set("Cookie", cookies[4]!)).body,
      ).toEqual([]);
      let completed = false;
      const retry = first().then((response) => {
        completed = true;
        return response;
      });
      await new Promise((resolve) => setTimeout(resolve, 200));
      expect(completed).toBe(false);
      release();
      expect((await original).status).toBe(201);
      expect((await retry).status).toBe(409);
      expect(await database.workspace.count({ where: { ownerId: users[4]! } })).toBe(1);
    } finally {
      release();
      await original;
      await database.workspace.deleteMany({ where: { ownerId: users[4]! } });
    }
  }, 60000);
  it("rechecks a session after a concurrent revocation holds the user lock", async () => {
    const created = await write().set("Cookie", cookies[4]!).send({ name: "Lock test" });
    expect(created.status).toBe(201);
    let release!: () => void;
    let locked!: () => void;
    const hold = new Promise<void>((resolve) => {
      release = resolve;
    });
    const ready = new Promise<void>((resolve) => {
      locked = resolve;
    });
    let reachedLock!: () => void;
    const attemptingLock = new Promise<void>((resolve) => {
      reachedLock = resolve;
    });
    const controlledDatabase = new Proxy(database, {
      get(target, property, receiver) {
        if (property === "$transaction")
          return (callback: (tx: unknown) => Promise<unknown>) =>
            target.$transaction((tx) =>
              callback(
                new Proxy(tx, {
                  get(transaction, name, txReceiver) {
                    const value = Reflect.get(transaction, name, txReceiver);
                    if (name === "$queryRaw")
                      return (...args: unknown[]) => {
                        reachedLock();
                        return Reflect.apply(value, transaction, args);
                      };
                    return value;
                  },
                }),
              ),
            );
        return Reflect.get(target, property, receiver);
      },
    });
    const controlledApp = express();
    controlledApp.use(express.json());
    controlledApp.use(
      "/api/workspaces",
      createWorkspaceRouter({
        database: controlledDatabase,
        tokens,
        origins: [origin],
        secureCookies: false,
        dummyHash: "unused",
      }),
    );
    const revocation = database.$transaction(
      async (tx) => {
        await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${users[4]!}::uuid FOR UPDATE`;
        await tx.session.update({ where: { id: sessions[4]! }, data: { revokedAt: new Date() } });
        locked();
        await hold;
      },
      { timeout: 30000 },
    );
    await ready;
    let complete = false;
    const update = request(controlledApp)
      .patch(`/api/workspaces/${created.body.id}`)
      .set("Origin", origin)
      .set("X-MindFlow-Request", "1")
      .set("Cookie", cookies[4]!)
      .send({ name: "Changed", description: null })
      .then((response) => {
        complete = true;
        return response;
      });
    try {
      await attemptingLock;
      await new Promise((resolve) => setTimeout(resolve, 200));
      expect(complete).toBe(false);
      release();
      await revocation;
      expect((await update).status).toBe(401);
      expect(
        (await database.workspace.findUniqueOrThrow({ where: { id: created.body.id } })).name,
      ).toBe("Lock test");
    } finally {
      release();
      await revocation;
      await update;
      await database.session.update({ where: { id: sessions[4]! }, data: { revokedAt: null } });
      await database.workspace.delete({ where: { id: created.body.id } });
    }
  }, 60000);
  it("creates a durable workspace and isolates access", async () => {
    expect((await request(app).get("/api/workspaces")).status).toBe(401);
    expect(
      (await request(app).get("/api/workspaces/not-a-uuid").set("Cookie", cookies[0]!)).status,
    ).toBe(400);
    expect(
      (
        await request(app)
          .post("/api/workspaces")
          .set("Cookie", cookies[0]!)
          .send({ name: "No origin" })
      ).status,
    ).toBe(403);
    expect(
      (
        await request(app)
          .post("/api/workspaces")
          .set("Origin", "http://evil.test")
          .set("X-MindFlow-Request", "1")
          .set("Cookie", cookies[0]!)
          .send({ name: "x" })
      ).status,
    ).toBe(403);
    expect(
      (
        await request(app)
          .post("/api/workspaces")
          .set("Origin", origin)
          .set("Cookie", cookies[0]!)
          .send({ name: "x" })
      ).status,
    ).toBe(403);
    for (const data of [
      { name: " " },
      { name: "x".repeat(101) },
      { name: "x", ownerId: users[1] },
      { name: "x", role: "Admin" },
    ]) {
      expect((await write().set("Cookie", cookies[0]!).send(data)).status).toBe(400);
    }
    expect(
      (
        await write()
          .set("Cookie", cookies[1]!)
          .set("X-MindFlow-Expected-User", users[0]!)
          .send({ name: "Wrong account" })
      ).status,
    ).toBe(409);
    expect(await database.workspace.count({ where: { ownerId: users[1]! } })).toBe(0);
    const created = await write()
      .set("Cookie", cookies[0]!)
      .send({ name: "  Research  ", description: "notes" });
    expect(created.status).toBe(201);
    expect(created.headers["x-mindflow-user"]).toBe(users[0]);
    expect(created.body).toMatchObject({
      name: "Research",
      description: "notes",
      ownerId: users[0],
      role: "Owner",
      settings: {},
    });
    workspaceId = created.body.id as string;
    const patchSettings = (id: string, cookie?: string) => {
      const call = request(app)
        .patch(`/api/workspaces/${id}`)
        .set("Origin", origin)
        .set("X-MindFlow-Request", "1");
      return cookie ? call.set("Cookie", cookie) : call;
    };
    expect((await patchSettings(workspaceId).send({ name: "x", description: null })).status).toBe(
      401,
    );
    expect(
      (
        await patchSettings(workspaceId, cookies[0])
          .set("X-MindFlow-Expected-User", users[1]!)
          .send({ name: "Wrong account", description: null })
      ).status,
    ).toBe(409);
    expect(
      (await patchSettings(workspaceId, cookies[1]).send({ name: "x", description: null })).status,
    ).toBe(404);
    for (const data of [
      { name: " ", description: null },
      { name: "x" },
      { name: "x", description: null, role: "Owner" },
    ]) {
      expect((await patchSettings(workspaceId, cookies[0]).send(data)).status).toBe(400);
    }
    expect(
      (
        await patchSettings(workspaceId, cookies[0]).send({
          name: "  Updated  ",
          description: " notes ",
        })
      ).body,
    ).toMatchObject({ name: "Updated", description: "notes" });
    expect(
      (await patchSettings(workspaceId, cookies[0]).send({ name: "Updated", description: null }))
        .body.description,
    ).toBeNull();
    expect(
      await authorizeWorkspace(database, users[0]!, workspaceId, "editSettings"),
    ).not.toBeNull();
    expect(await authorizeWorkspace(database, users[0]!, workspaceId, "unknown")).toBeNull();
    expect(await authorizeWorkspace(database, users[4]!, workspaceId, "read")).toBeNull();
    expect(
      await database.workspaceMembership.count({ where: { workspaceId, role: "Owner" } }),
    ).toBe(1);
    expect((await request(app).get("/api/workspaces").set("Cookie", cookies[1]!)).body).toEqual([]);
    expect(
      (await request(app).get(`/api/workspaces/${workspaceId}`).set("Cookie", cookies[1]!)).status,
    ).toBe(404);
    const second = await write().set("Cookie", cookies[0]!).send({ name: "Another" });
    expect(second.status).toBe(201);
    expect(second.body.description).toBeNull();
    const missing = await request(app)
      .get(`/api/workspaces/${randomUUID()}`)
      .set("Cookie", cookies[1]!);
    const inaccessible = await request(app)
      .get(`/api/workspaces/${second.body.id}`)
      .set("Cookie", cookies[1]!);
    expect(inaccessible.status).toBe(404);
    expect(inaccessible.body).toEqual(missing.body);
    await database.$disconnect();
    expect(
      (await database.workspace.findUniqueOrThrow({ where: { id: second.body.id } })).settings,
    ).toEqual({});
    for (const [i, role] of [
      [1, "Admin"],
      [2, "Member"],
      [3, "Viewer"],
    ] as const) {
      await database.workspaceMembership.create({ data: { workspaceId, userId: users[i]!, role } });
      expect(
        (await patchSettings(workspaceId, cookies[i]).send({ name: "Denied", description: null }))
          .status,
      ).toBe(404);
      expect(await authorizeWorkspace(database, users[i]!, workspaceId, "read")).not.toBeNull();
      expect(await authorizeWorkspace(database, users[i]!, workspaceId, "editSettings")).toBeNull();
      expect(
        (await request(app).get(`/api/workspaces/${workspaceId}`).set("Cookie", cookies[i]!)).body
          .role,
      ).toBe(role);
      expect(
        (await request(app).get(`/api/workspaces/${second.body.id}`).set("Cookie", cookies[i]!))
          .status,
      ).toBe(404);
    }
    await database.workspaceMembership.delete({
      where: { workspaceId_userId: { workspaceId, userId: users[3]! } },
    });
    expect(
      (await request(app).get(`/api/workspaces/${workspaceId}`).set("Cookie", cookies[3]!)).status,
    ).toBe(404);
    await database.session.update({ where: { id: sessions[0]! }, data: { revokedAt: new Date() } });
    expect((await request(app).get("/api/workspaces").set("Cookie", cookies[0]!)).status).toBe(401);
    await database.session.update({
      where: { id: sessions[1]! },
      data: { expiresAt: new Date(0) },
    });
    expect((await request(app).get("/api/workspaces").set("Cookie", cookies[1]!)).status).toBe(401);
    await database.user.update({ where: { id: users[2]! }, data: { status: "suspended" } });
    expect((await request(app).get("/api/workspaces").set("Cookie", cookies[2]!)).status).toBe(401);
  }, 60000);
  it("reports database failures safely and rolls back creation", async () => {
    const failingDatabase = new Proxy(database, {
      get(target, property, receiver) {
        if (property === "workspaceMembership")
          return {
            findMany: () => {
              throw new Error("private workspace text");
            },
          };
        if (property === "$transaction")
          return (callback: (tx: unknown) => Promise<unknown>) =>
            target.$transaction((tx) =>
              callback(
                new Proxy(tx, {
                  get(transaction, name, txReceiver) {
                    if (name === "workspaceMembership")
                      return {
                        create: () => {
                          throw new Error("private workspace text");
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
      "/api/workspaces",
      createWorkspaceRouter({
        database: failingDatabase,
        tokens,
        origins: [origin],
        secureCookies: false,
        dummyHash: "unused",
      }),
    );
    failingApp.use(
      (error: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
        res.status(500).json({ message: error.message });
      },
    );
    expect(
      (await request(failingApp).get("/api/workspaces").set("Cookie", cookies[4]!)).body,
    ).toEqual({ message: "Workspace operation failed" });
    expect(
      (
        await request(failingApp)
          .post("/api/workspaces")
          .set("Origin", origin)
          .set("X-MindFlow-Request", "1")
          .set("Cookie", cookies[4]!)
          .send({ name: "private workspace text" })
      ).status,
    ).toBe(500);
    expect(await database.workspace.count({ where: { ownerId: users[4]! } })).toBe(0);
  }, 60000);
});
