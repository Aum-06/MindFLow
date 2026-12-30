import { randomUUID } from "node:crypto";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { createDatabase } from "@mindflow/database";
import { createSilentLogger } from "@mindflow/observability";
import { createApp } from "../../../src/app/create-app.js";
import { issueToken } from "../../../src/modules/auth/security/tokens.js";
import { acceptDocumentDeletion } from "../../../src/modules/document/services/document-delete-accept.js";
import { claimDeletion } from "../../../src/modules/document/services/document-delete-cleanup.js";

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
  it("does not list, sign, or modify a document marked for deletion", async () => {
    await database.document.update({
      where: { id: documentId },
      data: { deletionRequestedAt: new Date() },
    });
    try {
      expect((await request(app).get(base()).set("Cookie", cookies[0]!)).body).toEqual([]);
      const signedBefore = sign.mock.calls.length;
      expect(
        (await request(app).get(`${base()}/${documentId}/source`).set("Cookie", cookies[0]!))
          .status,
      ).toBe(404);
      expect(sign.mock.calls.length).toBe(signedBefore);
      const updatedAt = (
        await database.document.findUniqueOrThrow({ where: { id: documentId } })
      ).updatedAt.toISOString();
      const response = await request(app)
        .patch(`${base()}/${documentId}`)
        .set("Cookie", cookies[0]!)
        .set("Origin", "http://localhost:5173")
        .set("X-MindFlow-Request", "1")
        .send({ name: "Forbidden", expectedUpdatedAt: updatedAt });
      expect(response.status).toBe(404);
    } finally {
      await database.document.update({
        where: { id: documentId },
        data: { deletionRequestedAt: null },
      });
    }
  }, 60000);
  it("keeps deletion jobs scoped and retains source identity until completion", async () => {
    const key = `synthetic-${randomUUID()}`;
    await expect(
      database.documentDeletionJob.create({
        data: {
          documentId,
          documentRefId: documentId,
          workspaceId: workspaces[1]!,
          objectKey: key,
        },
      }),
    ).rejects.toThrow();
    await database.documentDeletionJob.create({
      data: { documentId, documentRefId: documentId, workspaceId: workspaces[0]!, objectKey: key },
    });
    try {
      await expect(
        database.documentDeletionJob.update({ where: { documentId }, data: { state: "complete" } }),
      ).rejects.toThrow();
      await expect(database.document.delete({ where: { id: documentId } })).rejects.toThrow();
      await database.documentDeletionJob.update({
        where: { documentId },
        data: { state: "complete", documentRefId: null, objectKey: null, completedAt: new Date() },
      });
      expect(
        await database.documentDeletionJob.findUnique({ where: { documentId } }),
      ).toMatchObject({ state: "complete", objectKey: null });
    } finally {
      await database.documentDeletionJob.delete({ where: { documentId } });
    }
  }, 60000);
  it("atomically accepts a deletion only for authorized workspace members", async () => {
    const owner = { userId: users[0]!, sessionId: sessions[0]! };
    const viewer = { userId: users[3]!, sessionId: sessions[3]! };
    expect(await acceptDocumentDeletion(database, workspaces[0]!, documentId, viewer)).toBeNull();
    expect(await acceptDocumentDeletion(database, workspaces[1]!, documentId, owner)).toBeNull();
    try {
      expect(await acceptDocumentDeletion(database, workspaces[0]!, documentId, owner)).toEqual({
        state: "pending",
      });
      expect(await acceptDocumentDeletion(database, workspaces[0]!, documentId, owner)).toEqual({
        state: "pending",
      });
      expect((await request(app).get(base()).set("Cookie", cookies[0]!)).body).toEqual([]);
      expect(
        (await request(app).get(`${base()}/${documentId}/source`).set("Cookie", cookies[0]!))
          .status,
      ).toBe(404);
    } finally {
      await database.documentDeletionJob.deleteMany({ where: { documentId } });
      await database.document.update({
        where: { id: documentId },
        data: { deletionRequestedAt: null },
      });
    }
  }, 120000);
  it("exposes deletion acceptance and scoped status through the API", async () => {
    const id = randomUUID();
    await database.document.create({
      data: {
        id,
        workspaceId: workspaces[0]!,
        uploaderId: users[0]!,
        displayName: "API deletion.txt",
        sourceType: "TXT",
        byteSize: 1,
        objectKey: randomUUID(),
      },
    });
    const endpoint = `${base()}/${id}/deletion`;
    try {
      const viewer = await request(app)
        .post(endpoint)
        .set("Cookie", cookies[3]!)
        .set("Origin", "http://localhost:5173")
        .set("X-MindFlow-Request", "1")
        .send({});
      expect(viewer.status).toBe(404);
      const accepted = await request(app)
        .post(endpoint)
        .set("Cookie", cookies[0]!)
        .set("Origin", "http://localhost:5173")
        .set("X-MindFlow-Request", "1")
        .send({});
      expect(accepted.status).toBe(202);
      expect(accepted.body).toEqual({ state: "pending" });
      expect((await request(app).get(endpoint).set("Cookie", cookies[0]!)).body).toEqual({
        state: "pending",
      });
      expect(
        (
          await request(app)
            .get(`${base(workspaces[1])}/${id}/deletion`)
            .set("Cookie", cookies[0]!)
        ).status,
      ).toBe(404);
    } finally {
      await database.documentDeletionJob.deleteMany({ where: { documentId: id } });
      await database.document.deleteMany({ where: { id } });
    }
  }, 120000);
  it("serializes deletion acceptance with an in-flight source-signing request", async () => {
    const id = randomUUID();
    await database.document.create({
      data: {
        id,
        workspaceId: workspaces[0]!,
        uploaderId: users[0]!,
        displayName: "Signing race.txt",
        sourceType: "TXT",
        byteSize: 1,
        objectKey: randomUUID(),
      },
    });
    let entered!: () => void;
    let release!: () => void;
    const started = new Promise<void>((resolve) => {
      entered = resolve;
    });
    const proceed = new Promise<void>((resolve) => {
      release = resolve;
    });
    sign.mockImplementationOnce(async () => {
      entered();
      await proceed;
      return "synthetic-signed-value";
    });
    const source = request(app)
      .get(`${base()}/${id}/source`)
      .set("Cookie", cookies[0]!)
      .then((response) => response);
    try {
      await started;
      let accepted = false;
      const deletion = acceptDocumentDeletion(database, workspaces[0]!, id, {
        userId: users[0]!,
        sessionId: sessions[0]!,
      }).then((value) => {
        accepted = true;
        return value;
      });
      await new Promise((resolve) => setTimeout(resolve, 250));
      expect(accepted).toBe(false);
      release();
      expect((await source).status).toBe(200);
      expect(await deletion).toEqual({ state: "pending" });
      expect(
        (await request(app).get(`${base()}/${id}/source`).set("Cookie", cookies[0]!)).status,
      ).toBe(404);
    } finally {
      release();
      await source.catch(() => {});
      await database.documentDeletionJob.deleteMany({ where: { documentId: id } });
      await database.document.deleteMany({ where: { id } });
    }
  }, 120000);
  it("retains deletion work when upload completion evidence is missing", async () => {
    const id = randomUUID();
    const key = `synthetic-${randomUUID()}`;
    await database.document.create({
      data: {
        id,
        workspaceId: workspaces[0]!,
        uploaderId: users[0]!,
        displayName: "Cleanup.txt",
        sourceType: "TXT",
        byteSize: 1,
        objectKey: key,
      },
    });
    try {
      expect(
        await acceptDocumentDeletion(database, workspaces[0]!, id, {
          userId: users[0]!,
          sessionId: sessions[0]!,
        }),
      ).toEqual({ state: "pending" });
      expect(await claimDeletion(database, workspaces[1]!, id)).toBeNull();
      expect(await claimDeletion(database, workspaces[0]!, id)).toBeNull();
      expect(
        (await database.documentDeletionJob.findUniqueOrThrow({ where: { documentId: id } })).state,
      ).toBe("failed");
      expect(await database.document.findUnique({ where: { id } })).not.toBeNull();
    } finally {
      await database.documentDeletionJob.deleteMany({ where: { documentId: id } });
      await database.document.deleteMany({ where: { id } });
    }
  }, 120000);
  it("filters and sorts the complete workspace library with literal name matching", async () => {
    const ids = [randomUUID(), randomUUID(), randomUUID()];
    try {
      await database.document.createMany({
        data: [
          {
            id: ids[0]!,
            workspaceId: workspaces[0]!,
            uploaderId: users[0]!,
            displayName: "Alpha_100%.txt",
            sourceType: "TXT",
            byteSize: 10,
            objectKey: randomUUID(),
          },
          {
            id: ids[1]!,
            workspaceId: workspaces[0]!,
            uploaderId: users[0]!,
            displayName: "alpha other.pdf",
            sourceType: "PDF",
            byteSize: 20,
            objectKey: randomUUID(),
          },
          {
            id: ids[2]!,
            workspaceId: workspaces[1]!,
            uploaderId: users[0]!,
            displayName: "Alpha_100%.txt",
            sourceType: "TXT",
            byteSize: 30,
            objectKey: randomUUID(),
          },
        ],
      });
      const get = (query: Record<string, string>) =>
        request(app).get(base()).query(query).set("Cookie", cookies[0]!);
      expect(
        (await get({ search: "ALPHA", type: "TXT" })).body.map((item: { id: string }) => item.id),
      ).toEqual([ids[0]]);
      expect((await get({ search: "_100%" })).body.map((item: { id: string }) => item.id)).toEqual([
        ids[0],
      ]);
      expect((await get({ search: "not present" })).body).toEqual([]);
      expect(
        (await get({ sort: "size", direction: "asc" })).body.map((item: { id: string }) => item.id),
      ).toEqual([documentId, ids[0], ids[1]]);
      expect(
        (await get({ sort: "size", direction: "desc" })).body.map(
          (item: { id: string }) => item.id,
        ),
      ).toEqual([ids[1], ids[0], documentId]);
      expect((await get({ sort: "unknown" })).status).toBe(400);
      await get({ search: "private-search-marker" });
      expect(logLines.join("")).not.toContain("private-search-marker");
    } finally {
      await database.document.deleteMany({ where: { id: { in: ids } } });
    }
  }, 60000);
  it("organizes documents with workspace and role boundaries", async () => {
    const collectionIds: string[] = [];
    const tagIds: string[] = [];
    const write = async (
      method: "post" | "patch",
      path: string,
      cookie: string,
      body: Record<string, unknown>,
    ) => {
      if (method === "patch" && path.endsWith(`/${documentId}`) && !("expectedUpdatedAt" in body)) {
        const current = await database.document.findUniqueOrThrow({
          where: { id: documentId },
          select: { updatedAt: true },
        });
        body = { ...body, expectedUpdatedAt: current.updatedAt.toISOString() };
      }
      return (method === "post" ? request(app).post(path) : request(app).patch(path))
        .set("Cookie", cookie)
        .set("Origin", "http://localhost:5173")
        .set("X-MindFlow-Request", "1")
        .send(body);
    };
    try {
      const first = await write("post", `${base()}/collections`, cookies[2]!, { name: " First " });
      expect(first.status).toBe(201);
      expect(first.body.name).toBe("First");
      collectionIds.push(first.body.id);
      const second = await write("post", `${base()}/collections`, cookies[0]!, { name: "Second" });
      expect(second.status).toBe(201);
      collectionIds.push(second.body.id);
      const previous = await database.document.findUniqueOrThrow({
        where: { id: documentId },
        select: { updatedAt: true },
      });
      expect(
        (await write("post", `${base()}/collections`, cookies[0]!, { name: "first" })).status,
      ).toBe(409);
      expect(
        (await write("post", `${base()}/collections`, cookies[3]!, { name: "Viewer" })).status,
      ).toBe(404);
      expect(
        (
          await request(app)
            .post(`${base()}/collections`)
            .set("Cookie", cookies[0]!)
            .set("Origin", "http://localhost:5173")
            .set("X-MindFlow-Request", "1")
            .set("X-MindFlow-Expected-User", users[2]!)
            .send({ name: "Wrong identity" })
        ).status,
      ).toBe(409);
      const tag = await write("post", `${base()}/tags`, cookies[2]!, { name: "Topic" });
      expect(tag.status).toBe(201);
      tagIds.push(tag.body.id);
      expect((await write("post", `${base()}/tags`, cookies[0]!, { name: "topic" })).status).toBe(
        409,
      );
      expect(
        (
          await write("patch", `${base()}/${documentId}`, cookies[2]!, {
            name: "Renamed.txt",
            collections: collectionIds,
            tags: tagIds,
          })
        ).status,
      ).toBe(200);
      expect(
        (
          await write("patch", `${base()}/${documentId}`, cookies[0]!, {
            name: "Stale",
            expectedUpdatedAt: previous.updatedAt.toISOString(),
          })
        ).status,
      ).toBe(409);
      const filtered = await request(app)
        .get(base())
        .query({ collection: collectionIds[0], tag: tagIds[0] })
        .set("Cookie", cookies[3]!);
      expect(filtered.body).toMatchObject([
        { id: documentId, displayName: "Renamed.txt", sourceType: "TXT", byteSize: "4" },
      ]);
      expect(
        (
          await write("patch", `${base()}/${documentId}`, cookies[0]!, {
            collections: [collectionIds[1]],
          })
        ).status,
      ).toBe(200);
      expect(
        (
          await request(app)
            .get(base())
            .query({ collection: collectionIds[0] })
            .set("Cookie", cookies[0]!)
        ).body,
      ).toEqual([]);
      expect(
        (
          await request(app)
            .get(base())
            .query({ collection: collectionIds[1], tag: tagIds[0] })
            .set("Cookie", cookies[0]!)
        ).body,
      ).toHaveLength(1);
      expect(
        (
          await write("patch", `${base(workspaces[1])}/${documentId}`, cookies[0]!, {
            tags: tagIds,
          })
        ).status,
      ).toBe(404);
      expect(
        (
          await write("patch", `${base()}/${documentId}`, cookies[0]!, {
            collections: [randomUUID()],
          })
        ).status,
      ).toBe(404);
      expect(
        (await write("patch", `${base()}/${documentId}`, cookies[3]!, { name: "Forbidden" }))
          .status,
      ).toBe(404);
      const other = await database.documentCollection.create({
        data: { workspaceId: workspaces[1]!, name: "Other" },
      });
      collectionIds.push(other.id);
      expect(
        (await write("patch", `${base()}/${documentId}`, cookies[0]!, { collections: [other.id] }))
          .status,
      ).toBe(404);
      await expect(
        database.documentCollectionMembership.create({
          data: { workspaceId: workspaces[0]!, documentId, collectionId: other.id },
        }),
      ).rejects.toThrow();
    } finally {
      await database.document.update({
        where: { id: documentId },
        data: { displayName: "Synthetic.txt" },
      });
      await database.documentCollection.deleteMany({ where: { id: { in: collectionIds } } });
      await database.documentTag.deleteMany({ where: { id: { in: tagIds } } });
    }
  }, 240000);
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
