import { randomUUID } from "node:crypto";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { createDatabase } from "@mindflow/database";
import { createSilentLogger } from "@mindflow/observability";
import { createApp } from "../../../src/app/create-app.js";
import { issueToken } from "../../../src/modules/auth/security/tokens.js";

const url = process.env.TEST_DATABASE_URL;
const db = url ? createDatabase(url) : undefined;
(url ? describe : describe.skip)("document access with PostgreSQL", () => {
  const database = db!;
  const users = Array.from({ length: 5 }, () => randomUUID());
  const sessions = users.map(() => randomUUID());
  const cookies: string[] = [];
  const workspaces = [randomUUID(), randomUUID()];
  const documentId = randomUUID();
  const objectKey = randomUUID();
  const sign = vi.fn(async (key: string) => `signed:${key}`);
  const logLines: string[] = [];
  const logger = createSilentLogger();
  logger.level = "info";
  const streamSymbol = Object.getOwnPropertySymbols(logger).find(
    (symbol) => symbol.description === "pino.stream",
  );
  if (!streamSymbol) throw new Error("Logger stream unavailable");
  Object.defineProperty(logger, streamSymbol, {
    value: {
      write: (line: string) => {
        logLines.push(line);
      },
    },
    configurable: true,
    writable: true,
  });
  const tokens = {
    key: new TextEncoder().encode("integration-only-key-at-least-32-bytes"),
    issuer: "test",
    audience: "test",
  };
  const app = createApp({
    logger,
    corsOrigins: [],
    checkDatabase: async () => {},
    auth: {
      database,
      tokens,
      origins: ["http://localhost:5173"],
      secureCookies: false,
      dummyHash: "unused",
    },
    signSource: sign,
  });
  const base = (workspace = workspaces[0]) => `/api/workspaces/${workspace}/documents`;
  beforeAll(async () => {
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
    for (const workspaceId of workspaces)
      await database.$transaction(async (tx) => {
        await tx.workspace.create({
          data: { id: workspaceId, name: "Fixture", ownerId: users[0]! },
        });
        await tx.workspaceMembership.create({
          data: { workspaceId, userId: users[0]!, role: "Owner" },
        });
      });
    for (const [i, role] of (["Admin", "Member", "Viewer"] as const).entries())
      await database.workspaceMembership.create({
        data: { workspaceId: workspaces[0]!, userId: users[i + 1]!, role },
      });
    await database.document.create({
      data: {
        id: documentId,
        workspaceId: workspaces[0]!,
        uploaderId: users[0]!,
        displayName: "Synthetic.txt",
        sourceType: "TXT",
        byteSize: 4,
        objectKey,
      },
    });
  }, 60000);
  afterAll(async () => {
    await database.workspace.deleteMany({ where: { id: { in: workspaces } } });
    await database.session.deleteMany({ where: { userId: { in: users } } });
    await database.user.deleteMany({ where: { id: { in: users } } });
    await database.$disconnect();
  }, 60000);
  it("permits all four roles while hiding object keys", async () => {
    for (const cookie of cookies.slice(0, 4)) {
      const list = await request(app).get(base()).set("Cookie", cookie);
      expect(list.status).toBe(200);
      expect(list.headers["cache-control"]).toBe("no-store");
      expect(list.body).toMatchObject([
        { id: documentId, displayName: "Synthetic.txt", byteSize: "4" },
      ]);
      expect(JSON.stringify(list.body)).not.toContain(objectKey);
      const source = await request(app).get(`${base()}/${documentId}/source`).set("Cookie", cookie);
      expect(source.status).toBe(200);
      expect(source.body.url).toBe(`signed:${objectKey}`);
    }
  }, 60000);
  it("denies nonmembers, mismatched and guessed IDs, and signed-out requests", async () => {
    expect((await request(app).get(base())).status).toBe(401);
    expect((await request(app).get(`${base()}/${documentId}/source`)).status).toBe(401);
    expect(
      (
        await request(app)
          .post(base())
          .set("Cookie", cookies[0]!)
          .set("Origin", "http://localhost:5173")
          .set("X-MindFlow-Request", "1")
          .send({ objectKey })
      ).status,
    ).toBe(404);
    expect((await request(app).get(base()).set("Cookie", cookies[4]!)).status).toBe(404);
    for (const path of [
      `${base()}/${randomUUID()}/source`,
      `${base(workspaces[1])}/${documentId}/source`,
      `${base()}/${documentId}/source`,
    ]) {
      const cookie = path === `${base()}/${documentId}/source` ? cookies[4]! : cookies[0]!;
      expect((await request(app).get(path).set("Cookie", cookie)).status).toBe(404);
    }
    expect((await request(app).get(base(workspaces[1])).set("Cookie", cookies[0]!)).body).toEqual(
      [],
    );
  }, 60000);
  it("rechecks revoked membership and handles signing failure without exposing it", async () => {
    await database.workspaceMembership.delete({
      where: { workspaceId_userId: { workspaceId: workspaces[0]!, userId: users[3]! } },
    });
    expect((await request(app).get(base()).set("Cookie", cookies[3]!)).status).toBe(404);
    expect(
      (await request(app).get(`${base()}/${documentId}/source`).set("Cookie", cookies[3]!)).status,
    ).toBe(404);
    sign.mockRejectedValueOnce(new Error("secret signed URL"));
    const response = await request(app)
      .get(`${base()}/${documentId}/source`)
      .set("Cookie", cookies[0]!);
    expect(response.status).toBe(503);
    expect(JSON.stringify(response.body)).not.toContain("secret");
    const logs = logLines.join("");
    expect(logs).toContain("503");
    expect(logs).not.toContain(objectKey);
    expect(logs).not.toContain("secret signed URL");
    expect(logs).not.toContain(`signed:${objectKey}`);
  }, 60000);
  it("enforces document constraints and indexes", async () => {
    const fixture = {
      workspaceId: workspaces[0]!,
      uploaderId: users[0]!,
      displayName: "Fixture",
      sourceType: "TXT" as const,
      byteSize: 1,
      objectKey,
    };
    await expect(database.document.create({ data: fixture })).rejects.toThrow();
    await expect(
      database.document.create({ data: { ...fixture, objectKey: randomUUID(), byteSize: -1 } }),
    ).rejects.toThrow();
    await expect(
      database.document.create({
        data: { ...fixture, objectKey: randomUUID(), workspaceId: randomUUID() },
      }),
    ).rejects.toThrow();
    await expect(
      database.$executeRaw`INSERT INTO "Document" ("id", "workspaceId", "uploaderId", "displayName", "sourceType", "byteSize", "objectKey", "updatedAt") VALUES (${randomUUID()}::uuid, ${workspaces[0]}::uuid, ${users[0]}::uuid, 'Fixture', 'INVALID'::"DocumentSourceType", 1, ${randomUUID()}, now())`,
    ).rejects.toThrow();
    const indexes = await database.$queryRaw<
      Array<{ indexname: string }>
    >`SELECT indexname FROM pg_indexes WHERE schemaname = current_schema() AND tablename = 'Document'`;
    expect(indexes.map((index) => index.indexname)).toContain(
      "Document_workspaceId_createdAt_id_idx",
    );
    expect(randomUUID()).not.toBe(objectKey);
  }, 60000);
  it("rejects expired tokens and revoked sessions for both reads", async () => {
    const expired = `mindflow_access=${await issueToken(tokens, "access", { userId: users[0]!, sessionId: sessions[0]! }, new Date(Date.now() - 1000))}`;
    await database.session.update({ where: { id: sessions[1]! }, data: { revokedAt: new Date() } });
    for (const cookie of [expired, cookies[1]!]) {
      expect((await request(app).get(base()).set("Cookie", cookie)).status).toBe(401);
      expect(
        (await request(app).get(`${base()}/${documentId}/source`).set("Cookie", cookie)).status,
      ).toBe(401);
    }
  }, 60000);
  it("sanitizes database errors before logging them", async () => {
    const brokenDatabase = new Proxy(database, {
      get(target, property, receiver) {
        if (property === "document")
          return new Proxy(target.document, {
            get(delegate, action, delegateReceiver) {
              if (action === "findMany")
                return async () => {
                  throw new Error("sensitive database failure marker");
                };
              return Reflect.get(delegate, action, delegateReceiver);
            },
          });
        return Reflect.get(target, property, receiver);
      },
    });
    const failingApp = createApp({
      logger,
      corsOrigins: [],
      checkDatabase: async () => {},
      auth: {
        database: brokenDatabase,
        tokens,
        origins: [],
        secureCookies: false,
        dummyHash: "unused",
      },
      signSource: sign,
    });
    const response = await request(failingApp).get(base()).set("Cookie", cookies[0]!);
    expect(response.status).toBe(500);
    expect(JSON.stringify(response.body)).not.toContain("sensitive database failure marker");
    expect(logLines.join("")).not.toContain("sensitive database failure marker");
  }, 60000);
});
