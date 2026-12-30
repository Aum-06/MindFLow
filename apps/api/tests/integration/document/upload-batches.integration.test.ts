import { createHash, randomUUID } from "node:crypto";
import { PDFDocument } from "pdf-lib";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { createDatabase } from "@mindflow/database";
import { createSilentLogger } from "@mindflow/observability";
import { createApp } from "../../../src/app/create-app.js";
import { issueToken } from "../../../src/modules/auth/security/tokens.js";
import { expireUploadBatch } from "../../../src/modules/document/services/upload-retention.js";
import { createUploadRetentionRunner } from "../../../src/modules/document/services/upload-retention-runner.js";
import { uploadLockName } from "../../../src/modules/document/services/upload-lock.js";
import { claimUploadSlot } from "../../../src/modules/document/services/upload-claim-service.js";
import { createUploadBatchService } from "../../../src/modules/document/services/upload-batch-service.js";
import { createUploadAttemptService } from "../../../src/modules/document/services/upload-attempt-service.js";
import { finalizeUpload } from "../../../src/modules/document/services/upload-finalize-service.js";
import { claimRecoveryAttempt } from "../../../src/modules/document/services/upload-recovery-claim.js";
import { reconcileUploadCleanup } from "../../../src/modules/document/services/upload-reconcile-cleanup.js";
import { reconcileCompletion } from "../../../src/modules/document/services/upload-reconcile-completion.js";
import { createUploadRecoveryRunner } from "../../../src/modules/document/services/upload-recovery-runner.js";
import type { UploadStorage } from "../../../src/modules/document/storage/upload-storage.js";
import { verifyCompletedUpload } from "../../../src/modules/document/services/upload-verification.js";
import { admitUploadContent } from "../../../src/modules/document/validation/content-admission.js";
import { UPLOAD_RETRY_WINDOW_MS } from "../../../src/modules/document/validation/upload-idempotency.js";
import { acceptDocumentDeletion } from "../../../src/modules/document/services/document-delete-accept.js";
import {
  claimDeletion,
  cleanupDeletion,
} from "../../../src/modules/document/services/document-delete-cleanup.js";

const url = process.env.TEST_DATABASE_URL;
const database = url ? createDatabase(url) : undefined;
(url ? describe : describe.skip)("upload batches with PostgreSQL", () => {
  const db = database!;
  const users = Array.from({ length: 5 }, () => randomUUID());
  const sessions = users.map(() => randomUUID());
  const workspaces = [randomUUID(), randomUUID()];
  const cookies: string[] = [];
  const requestUploadRecovery = vi.fn();
  const parts = new Map<string, { key: string; writeId: string; bytes?: Buffer }>();
  const objects = new Map<string, { writeId: string; bytes: Buffer }>();
  const transferStorage: UploadStorage = {
    async initiate(key, writeId) {
      const id = randomUUID();
      parts.set(id, { key, writeId });
      return id;
    },
    async uploadPart(_key, id, bytes) {
      const part = parts.get(id);
      if (!part) throw new Error("missing");
      part.bytes = Buffer.from(bytes);
      return "etag";
    },
    async complete(key, id) {
      const part = parts.get(id);
      if (!part) return "closed";
      if (part.key !== key || !part.bytes) throw new Error("missing");
      objects.set(key, { writeId: part.writeId, bytes: part.bytes });
      parts.delete(id);
      return "committed";
    },
    async abort(_key, id) {
      parts.delete(id);
    },
    async isClosed(_key, id) {
      return !parts.has(id);
    },
    async inspect(key) {
      const object = objects.get(key);
      return object ? { writeId: object.writeId, size: object.bytes.length } : null;
    },
    async read(key) {
      const object = objects.get(key);
      if (!object) throw new Error("missing");
      return object;
    },
    async remove(key) {
      objects.delete(key);
    },
  };
  const tokens = {
    key: new TextEncoder().encode("integration-only-key-at-least-32-bytes"),
    issuer: "test",
    audience: "test",
  };
  const app = createApp({
    logger: createSilentLogger(),
    corsOrigins: [],
    checkDatabase: async () => {},
    requestUploadRecovery,
    uploadStorage: transferStorage,
    auth: {
      database: db,
      tokens,
      origins: ["http://localhost:5173"],
      secureCookies: false,
      dummyHash: "unused",
    },
  });
  const base = (workspace: string = workspaces[0]!) =>
    `/api/workspaces/${workspace}/documents/uploads`;
  const ref = (at = Date.now()) => `${at}.${randomUUID()}`;
  const fixtureHash = createHash("sha256").update("x").digest("hex");
  const admit = (name: string, text: string) => {
    const result = admitUploadContent(name, Buffer.from(text));
    if (result.kind !== "admitted") throw new Error("Fixture admission failed");
    return result.value;
  };
  const verifyFixture = async (writeId: string, objectKey: string) => {
    const result = await verifyCompletedUpload(
      {
        complete: async () => "committed",
        inspect: async () => ({ writeId, size: 1 }),
        read: async () => ({ writeId, bytes: Buffer.from("x") }),
      },
      {
        writeId,
        objectKey,
        uploadId: "synthetic-upload",
        partEtag: "synthetic-etag",
        fingerprint: fixtureHash,
        size: 1,
      },
    );
    if (result.kind !== "verified") throw new Error("Fixture verification failed");
    return result.value;
  };
  const post = (user: number, key: string, workspace: string = workspaces[0]!) =>
    request(app)
      .post(base(workspace))
      .set("Origin", "http://localhost:5173")
      .set("X-MindFlow-Request", "1")
      .set("X-MindFlow-Expected-User", users[user]!)
      .set("Cookie", cookies[user]!)
      .set("Idempotency-Key", key);
  const waitForReferenceLock = async (workspaceId: string, userId: string, key: string) => {
    const name = uploadLockName(workspaceId, userId, key);
    for (let i = 0; i < 100; i++) {
      const result = await db.$transaction(
        (tx) =>
          tx.$queryRaw<
            { acquired: boolean }[]
          >`SELECT pg_try_advisory_xact_lock(hashtextextended(${name}, 0)) AS acquired`,
      );
      if (result[0]?.acquired === false) return;
      await new Promise((resolve) => setTimeout(resolve, 10));
    }
    throw new Error("Upload reference lock was not acquired");
  };
  const prepareCompletion = async (user: number) => {
    const response = await post(user, ref()).send({ files: [{ name: "verified.txt", size: 1 }] });
    expect(response.status).toBe(200);
    const batchId = response.body.id as string;
    const slotId = response.body.files[0].id as string;
    const claims = { userId: users[user]!, sessionId: sessions[user]! };
    const claim = await claimUploadSlot(db, workspaces[0]!, batchId, slotId, claims);
    if (claim.kind !== "claimed") throw new Error("Missing claim");
    const lease = {
      batchId,
      slotId,
      attemptId: claim.attemptId,
      owner: claim.owner,
      generation: claim.generation,
    };
    const service = createUploadAttemptService(db);
    expect(await service.recordContent(lease, admit("verified.txt", "x"))).toBe("ok");
    expect(await service.recordUploadId(lease, "synthetic-upload")).toBe(true);
    expect(await service.recordCompletion(lease, "synthetic-etag")).toBe(true);
    return {
      lease,
      claims,
      verified: await verifyFixture(claim.attemptId, claim.objectKey),
    };
  };

  beforeAll(async () => {
    for (let i = 0; i < users.length; i++) {
      await db.user.create({ data: { id: users[i]!, email: `${users[i]}@example.test` } });
      await db.session.create({
        data: {
          id: sessions[i]!,
          userId: users[i]!,
          lastActivityAt: new Date(),
          expiresAt: new Date(Date.now() + 3_600_000),
        },
      });
      cookies.push(
        `mindflow_access=${await issueToken(tokens, "access", { userId: users[i]!, sessionId: sessions[i]! }, new Date(Date.now() + 3_600_000))}`,
      );
    }
    for (const workspace of workspaces) {
      await db.$transaction(
        async (tx) => {
          await tx.workspace.create({
            data: { id: workspace, name: "Upload fixture", ownerId: users[0]! },
          });
          await tx.workspaceMembership.create({
            data: { workspaceId: workspace, userId: users[0]!, role: "Owner" },
          });
        },
        { timeout: 20_000 },
      );
    }
    for (const [index, role] of (["Admin", "Member", "Viewer"] as const).entries()) {
      await db.workspaceMembership.create({
        data: { workspaceId: workspaces[0]!, userId: users[index + 1]!, role },
      });
    }
  }, 60000);
  afterAll(async () => {
    await db.documentUploadSlot.updateMany({
      where: { batch: { workspaceId: { in: workspaces } }, state: "stored" },
      data: {
        state: "pending",
        documentId: null,
        storedObjectKey: null,
        storedAttemptId: null,
        storedAttemptState: null,
      },
    });
    await db.documentUploadAttempt.deleteMany({
      where: { slot: { batch: { workspaceId: { in: workspaces } } } },
    });
    await db.documentUploadSlot.deleteMany({
      where: { batch: { workspaceId: { in: workspaces } } },
    });
    await db.documentUploadBatch.deleteMany({ where: { workspaceId: { in: workspaces } } });
    await db.workspace.deleteMany({ where: { id: { in: workspaces } } });
    await db.session.deleteMany({ where: { id: { in: sessions } } });
    await db.user.deleteMany({ where: { id: { in: users } } });
    await db.$disconnect();
  }, 60000);

  it("allows owners, admins and members, and denies viewers and nonmembers", async () => {
    for (const user of [0, 1, 2])
      expect((await post(user, ref()).send({ files: [{ name: "a.txt", size: 1 }] })).status).toBe(
        200,
      );
    for (const user of [3, 4])
      expect((await post(user, ref()).send({ files: [{ name: "a.txt", size: 1 }] })).status).toBe(
        404,
      );
    expect(
      (await post(1, ref(), workspaces[1]).send({ files: [{ name: "a.txt", size: 1 }] })).status,
    ).toBe(404);
  });

  it("stores a text upload once and rejects changed retry bytes", async () => {
    const created = await post(0, ref()).send({ files: [{ name: "note.txt", size: 5 }] });
    expect(created.status).toBe(200);
    const endpoint = `${base()}/${created.body.id}/files/${created.body.files[0].id}`;
    const transfer = (bytes: Buffer, user = 0) =>
      request(app)
        .post(endpoint)
        .set("Origin", "http://localhost:5173")
        .set("X-MindFlow-Request", "1")
        .set("X-MindFlow-Expected-User", users[user]!)
        .set("Cookie", cookies[user]!)
        .set("Content-Type", "application/octet-stream")
        .send(bytes);
    const first = await transfer(Buffer.from("hello"));
    expect(first.status).toBe(200);
    expect(first.body.state).toBe("stored");
    const replay = await transfer(Buffer.from("hello"));
    expect(replay.body).toEqual(first.body);
    expect((await transfer(Buffer.from("world"))).status).toBe(409);
    expect((await transfer(Buffer.from("hello"), 1)).status).toBe(404);
    expect((await transfer(Buffer.from("hello"), 3)).status).toBe(404);
    expect((await transfer(Buffer.from("hello"), 4)).status).toBe(404);
    expect(await db.document.count({ where: { id: first.body.documentId } })).toBe(1);
  });
  it("keeps deleted upload replays terminal while source cleanup completes", async () => {
    const created = await post(0, ref()).send({ files: [{ name: "deleted.txt", size: 1 }] });
    expect(created.status).toBe(200);
    const batchId = created.body.id as string;
    const slotId = created.body.files[0].id as string;
    const endpoint = `${base()}/${batchId}/files/${slotId}`;
    const transfer = () =>
      request(app)
        .post(endpoint)
        .set("Origin", "http://localhost:5173")
        .set("X-MindFlow-Request", "1")
        .set("X-MindFlow-Expected-User", users[0]!)
        .set("Cookie", cookies[0]!)
        .set("Content-Type", "application/octet-stream")
        .send(Buffer.from("x"));
    const first = await transfer();
    expect(first.status).toBe(200);
    const documentId = first.body.documentId as string;
    try {
      expect(
        await acceptDocumentDeletion(db, workspaces[0]!, documentId, {
          userId: users[0]!,
          sessionId: sessions[0]!,
        }),
      ).toEqual({ state: "pending" });
      const status = await request(app).get(`${base()}/${batchId}`).set("Cookie", cookies[0]!);
      expect(status.body.files[0]).toMatchObject({ state: "deleted", documentId: null });
      const replay = await transfer();
      expect(replay.status).toBe(410);
      expect(replay.body.error.code).toBe("UPLOAD_DOCUMENT_DELETED");
      const lease = await claimDeletion(db, workspaces[0]!, documentId);
      expect(lease).not.toBeNull();
      const failing = {
        complete: transferStorage.complete,
        remove: vi.fn().mockRejectedValue(new Error("ambiguous")),
        inspect: vi.fn().mockRejectedValue(new Error("unavailable")),
      };
      expect(await cleanupDeletion(db, failing, lease!)).toBe("pending");
      expect(
        (await db.documentDeletionJob.findUniqueOrThrow({ where: { documentId } })).state,
      ).toBe("failed");
      expect(await claimDeletion(db, workspaces[0]!, documentId)).toBeNull();
      await db.documentDeletionJob.update({ where: { documentId }, data: { nextRetryAt: null } });
      const retry = await claimDeletion(db, workspaces[0]!, documentId);
      expect(retry!.generation).toBeGreaterThan(lease!.generation);
      const stale = {
        complete: transferStorage.complete,
        remove: vi.fn().mockResolvedValue(undefined),
        inspect: vi.fn().mockResolvedValue(null),
      };
      expect(await cleanupDeletion(db, stale, lease!)).toBe("lease_lost");
      expect(await cleanupDeletion(db, transferStorage, retry!)).toBe("complete");
      expect((await transfer()).body.error.code).toBe("UPLOAD_DOCUMENT_DELETED");
    } finally {
      await db.$transaction(
        async (tx) => {
          await tx.documentUploadAttempt.deleteMany({ where: { slotId } });
          await tx.documentUploadSlot.deleteMany({ where: { id: slotId } });
          await tx.documentUploadBatch.deleteMany({ where: { id: batchId } });
          await tx.documentDeletionJob.deleteMany({ where: { documentId } });
          await tx.document.deleteMany({ where: { id: documentId } });
        },
        { timeout: 20000 },
      );
    }
  }, 120000);

  it("admits a modern PDF through the transfer endpoint", async () => {
    const pdf = await PDFDocument.create();
    pdf.addPage();
    const bytes = Buffer.from(await pdf.save());
    const created = await post(0, ref()).send({
      files: [{ name: "paper.pdf", size: bytes.length }],
    });
    const response = await request(app)
      .post(`${base()}/${created.body.id}/files/${created.body.files[0].id}`)
      .set("Origin", "http://localhost:5173")
      .set("X-MindFlow-Request", "1")
      .set("Cookie", cookies[0]!)
      .set("Content-Type", "application/octet-stream")
      .send(bytes);
    expect(response.status).toBe(200);
    expect(response.body.state).toBe("stored");
  }, 30000);

  it("does not publish if the session is revoked during transfer", async () => {
    const created = await post(2, ref()).send({ files: [{ name: "revoke.txt", size: 1 }] });
    const endpoint = `${base()}/${created.body.id}/files/${created.body.files[0].id}`;
    let release!: () => void;
    let signal!: () => void;
    const waiting = new Promise<void>((resolve) => {
      signal = resolve;
    });
    const proceed = new Promise<void>((resolve) => {
      release = resolve;
    });
    const original = transferStorage.uploadPart;
    transferStorage.uploadPart = async (...args) => {
      const etag = await original(...args);
      signal();
      await proceed;
      return etag;
    };
    const pending = request(app)
      .post(endpoint)
      .set("Origin", "http://localhost:5173")
      .set("X-MindFlow-Request", "1")
      .set("Cookie", cookies[2]!)
      .set("Content-Type", "application/octet-stream")
      .send(Buffer.from("x"))
      .then((value) => value);
    try {
      await waiting;
      await db.session.update({ where: { id: sessions[2] }, data: { revokedAt: new Date() } });
      release();
      expect((await pending).status).toBe(503);
      const slot = await db.documentUploadSlot.findUniqueOrThrow({
        where: { id: created.body.files[0].id },
      });
      expect(slot.documentId).toBeNull();
      expect(slot.state).toBe("reconciling");
    } finally {
      release();
      transferStorage.uploadPart = original;
      await db.session.update({ where: { id: sessions[2] }, data: { revokedAt: null } });
    }
  }, 30000);

  it("does not offer retry after a member is demoted to viewer", async () => {
    const created = await post(2, ref()).send({ files: [{ name: "demoted.txt", size: 1 }] });
    const slotId = created.body.files[0].id as string;
    await db.documentUploadSlot.update({ where: { id: slotId }, data: { state: "retryable" } });
    await db.workspaceMembership.update({
      where: { workspaceId_userId: { workspaceId: workspaces[0]!, userId: users[2]! } },
      data: { role: "Viewer" },
    });
    try {
      const status = await request(app)
        .get(`${base()}/${created.body.id}`)
        .set("Cookie", cookies[2]!);
      expect(status.status).toBe(200);
      expect(status.body.files[0]).toMatchObject({
        state: "rejected",
        error: "UPLOAD_PERMISSION_REVOKED",
      });
    } finally {
      await db.workspaceMembership.update({
        where: { workspaceId_userId: { workspaceId: workspaces[0]!, userId: users[2]! } },
        data: { role: "Member" },
      });
    }
  });

  it("rejects JSON before parsing a transfer body and rejects invalid text without storage", async () => {
    const created = await post(0, ref()).send({ files: [{ name: "invalid.txt", size: 1 }] });
    const endpoint = `${base()}/${created.body.id}/files/${created.body.files[0].id}`;
    const auth = (req: request.Test) =>
      req
        .set("Origin", "http://localhost:5173")
        .set("X-MindFlow-Request", "1")
        .set("Cookie", cookies[0]!);
    expect((await auth(request(app).post(endpoint)).send({ bytes: "x" })).status).toBe(415);
    const invalid = await auth(request(app).post(endpoint))
      .set("Content-Type", "application/octet-stream")
      .send(Buffer.from([0]));
    expect(invalid.status).toBe(422);
    expect(
      (await db.documentUploadSlot.findUniqueOrThrow({ where: { id: created.body.files[0].id } }))
        .state,
    ).toBe("rejected");
  });

  it("enforces the streamed byte limit even when the manifest claims the maximum", async () => {
    const created = await post(0, ref()).send({ files: [{ name: "large.txt", size: 10_000_000 }] });
    const response = await request(app)
      .post(`${base()}/${created.body.id}/files/${created.body.files[0].id}`)
      .set("Origin", "http://localhost:5173")
      .set("X-MindFlow-Request", "1")
      .set("Cookie", cookies[0]!)
      .set("Content-Type", "application/octet-stream")
      .send(Buffer.alloc(10_000_001, 0x61));
    expect(response.status).toBe(413);
    expect(
      (await db.documentUploadSlot.findUniqueOrThrow({ where: { id: created.body.files[0].id } }))
        .documentId,
    ).toBeNull();
  }, 30000);

  it("serializes concurrent replays and hides batch internals", async () => {
    const key = ref();
    const manifest = {
      files: [
        { name: "a.txt", size: 1 },
        { name: "b.md", size: 2 },
      ],
    };
    const [first, second] = await Promise.all([
      post(0, key).send(manifest),
      post(0, key, workspaces[0]!.toUpperCase()).send(manifest),
    ]);
    expect(first.status).toBe(200);
    expect(second.status).toBe(200);
    expect(first.body).toEqual(second.body);
    expect(first.body.files).toHaveLength(2);
    expect(JSON.stringify(first.body)).not.toContain(key);
    expect(JSON.stringify(first.body)).not.toContain("objectKey");
    expect((await post(0, key).send({ files: [{ name: "other.txt", size: 1 }] })).status).toBe(409);
    expect(
      (await request(app).get(`${base()}/${first.body.id}`).set("Cookie", cookies[0]!)).status,
    ).toBe(200);
    expect(
      (
        await request(app)
          .get(`${base(workspaces[1])}/${first.body.id}`)
          .set("Cookie", cookies[0]!)
      ).status,
    ).toBe(404);
    expect(
      (await request(app).get(`${base()}/${first.body.id}`).set("Cookie", cookies[1]!)).status,
    ).toBe(404);
    expect(requestUploadRecovery).toHaveBeenCalledTimes(1);
    expect(requestUploadRecovery).toHaveBeenCalledWith(workspaces[0], first.body.id);
  });

  it("rejects too many slots and expired references", async () => {
    expect(
      (await post(0, ref()).send({ files: Array(11).fill({ name: "a.txt", size: 1 }) })).status,
    ).toBe(400);
    expect(
      (
        await post(0, ref(Date.now() - 31 * 24 * 60 * 60 * 1000)).send({
          files: [{ name: "a.txt", size: 1 }],
        })
      ).status,
    ).toBe(410);
  });

  it("keeps valid siblings pending when file metadata fails admission", async () => {
    const response = await post(0, ref()).send({
      files: [
        { name: "valid.txt", size: 1 },
        { name: "large.pdf", size: 10_000_001 },
        { name: "empty.md", size: 0 },
        { name: "bad.exe", size: 1 },
      ],
    });
    expect(response.status).toBe(200);
    expect(
      response.body.files.map((file: { state: string; error: string | null }) => [
        file.state,
        file.error,
      ]),
    ).toEqual([
      ["pending", null],
      ["rejected", "FILE_TOO_LARGE"],
      ["rejected", "EMPTY_FILE"],
      ["rejected", "UNSUPPORTED_TYPE"],
    ]);
  });

  it("serializes slot claims and scopes them to the authorized uploader and workspace", async () => {
    const response = await post(0, ref()).send({ files: [{ name: "claim.txt", size: 1 }] });
    expect(response.status).toBe(200);
    const batchId = response.body.id as string;
    const slotId = response.body.files[0].id as string;
    const claims = { userId: users[0]!, sessionId: sessions[0]! };
    const other = { userId: users[1]!, sessionId: sessions[1]! };
    expect((await claimUploadSlot(db, workspaces[1]!, batchId, slotId, claims)).kind).toBe(
      "denied",
    );
    expect((await claimUploadSlot(db, workspaces[0]!, batchId, slotId, other)).kind).toBe("denied");
    const results = await Promise.all([
      claimUploadSlot(db, workspaces[0]!, batchId, slotId, claims),
      claimUploadSlot(db, workspaces[0]!, batchId, slotId, claims),
    ]);
    expect(results.map((result) => result.kind).sort()).toEqual(["busy", "claimed"]);
    const claim = results.find((result) => result.kind === "claimed");
    if (!claim || claim.kind !== "claimed") throw new Error("Missing claim");
    expect(await db.documentUploadAttempt.count({ where: { slotId } })).toBe(1);
    await db.documentUploadAttempt.update({
      where: { id: claim.attemptId },
      data: { state: "cleanup" },
    });
    await db.documentUploadAttempt.update({
      where: { id: claim.attemptId },
      data: { state: "cleaned" },
    });
  });

  it("allows only one scoped recovery worker to take over an expired lease", async () => {
    const response = await post(0, ref()).send({ files: [{ name: "recover.txt", size: 1 }] });
    const batchId = response.body.id as string;
    const slotId = response.body.files[0].id as string;
    const original = await claimUploadSlot(db, workspaces[0]!, batchId, slotId, {
      userId: users[0]!,
      sessionId: sessions[0]!,
    });
    if (original.kind !== "claimed") throw new Error("Missing claim");
    const scope = { workspaceId: workspaces[0]!, batchId, slotId, attemptId: original.attemptId };
    expect(await claimRecoveryAttempt(db, { ...scope, workspaceId: workspaces[1]! })).toBeNull();
    expect(await claimRecoveryAttempt(db, scope)).toBeNull();
    await db.documentUploadAttempt.update({
      where: { id: original.attemptId },
      data: { leaseExpiresAt: new Date(0) },
    });
    const recovered = await Promise.all([
      claimRecoveryAttempt(db, scope),
      claimRecoveryAttempt(db, scope),
    ]);
    expect(recovered.filter(Boolean)).toHaveLength(1);
    const winner = recovered.find((value) => value !== null);
    expect(winner?.generation).toBe(2);
    expect((await db.documentUploadSlot.findUniqueOrThrow({ where: { id: slotId } })).state).toBe(
      "reconciling",
    );
    expect(
      await createUploadAttemptService(db).recordContent(
        {
          batchId,
          slotId,
          attemptId: original.attemptId,
          owner: original.owner,
          generation: original.generation,
        },
        admit("recover.txt", "x"),
      ),
    ).toBe("lease_lost");
    await db.documentUploadAttempt.update({
      where: { id: original.attemptId },
      data: { state: "cleanup" },
    });
    await db.documentUploadAttempt.update({
      where: { id: original.attemptId },
      data: { state: "cleaned" },
    });
  });

  it("fences attempt changes and rejects different bytes on a retry", async () => {
    const response = await post(0, ref()).send({ files: [{ name: "retry.txt", size: 1 }] });
    const batchId = response.body.id as string;
    const slotId = response.body.files[0].id as string;
    const claims = { userId: users[0]!, sessionId: sessions[0]! };
    const service = createUploadAttemptService(db);
    const first = await claimUploadSlot(db, workspaces[0]!, batchId, slotId, claims);
    if (first.kind !== "claimed") throw new Error("Missing first claim");
    const firstLease = {
      batchId,
      slotId,
      attemptId: first.attemptId,
      owner: first.owner,
      generation: first.generation,
    };
    expect(await service.recordContent(firstLease, admit("retry.txt", "a"))).toBe("ok");
    await db.documentUploadAttempt.update({
      where: { id: first.attemptId },
      data: { state: "cleanup" },
    });
    await db.documentUploadAttempt.update({
      where: { id: first.attemptId },
      data: { state: "cleaned" },
    });
    await db.documentUploadSlot.update({ where: { id: slotId }, data: { state: "retryable" } });
    const second = await claimUploadSlot(db, workspaces[0]!, batchId, slotId, claims);
    if (second.kind !== "claimed") throw new Error("Missing second claim");
    const secondLease = {
      batchId,
      slotId,
      attemptId: second.attemptId,
      owner: second.owner,
      generation: second.generation,
    };
    expect(await service.recordContent(secondLease, admit("retry.txt", "b"))).toBe("conflict");
    expect(
      (await db.documentUploadAttempt.findUniqueOrThrow({ where: { id: second.attemptId } })).state,
    ).toBe("cleaned");
    const third = await claimUploadSlot(db, workspaces[0]!, batchId, slotId, claims);
    if (third.kind !== "claimed") throw new Error("Missing third claim");
    const thirdLease = {
      batchId,
      slotId,
      attemptId: third.attemptId,
      owner: third.owner,
      generation: third.generation,
    };
    expect(await service.recordContent(thirdLease, admit("retry.txt", "a"))).toBe("ok");
    await db.documentUploadAttempt.update({
      where: { id: third.attemptId },
      data: { leaseOwner: randomUUID(), leaseGeneration: 2 },
    });
    expect(await service.recordUploadId(thirdLease, "late-upload-id")).toBe(false);
    expect(
      (await db.documentUploadAttempt.findUniqueOrThrow({ where: { id: third.attemptId } }))
        .uploadId,
    ).toBeNull();
    await db.documentUploadAttempt.update({
      where: { id: third.attemptId },
      data: { state: "cleanup" },
    });
    await db.documentUploadAttempt.update({
      where: { id: third.attemptId },
      data: { state: "cleaned" },
    });
  });

  it("records completion intent before a provider completion can be issued", async () => {
    const response = await post(0, ref()).send({ files: [{ name: "complete.txt", size: 1 }] });
    const batchId = response.body.id as string;
    const slotId = response.body.files[0].id as string;
    const claim = await claimUploadSlot(db, workspaces[0]!, batchId, slotId, {
      userId: users[0]!,
      sessionId: sessions[0]!,
    });
    if (claim.kind !== "claimed") throw new Error("Missing claim");
    const lease = {
      batchId,
      slotId,
      attemptId: claim.attemptId,
      owner: claim.owner,
      generation: claim.generation,
    };
    const service = createUploadAttemptService(db);
    expect(await service.recordUploadId(lease, "upload-id")).toBe(false);
    expect(await service.recordContent(lease, admit("complete.txt", "c"))).toBe("ok");
    expect(await service.recordUploadId(lease, "upload-id")).toBe(true);
    expect(await service.recordCompletion(lease, "etag")).toBe(true);
    const recorded = await db.documentUploadAttempt.findUniqueOrThrow({
      where: { id: claim.attemptId },
    });
    expect(recorded).toMatchObject({
      state: "completing",
      uploadId: "upload-id",
      partEtag: "etag",
      completionRequested: true,
    });
    await db.documentUploadAttempt.update({
      where: { id: claim.attemptId },
      data: { state: "cleanup" },
    });
    await db.documentUploadAttempt.update({
      where: { id: claim.attemptId },
      data: { state: "cleaned" },
    });
  });

  it("rejects a file whose received size differs from its manifest", async () => {
    const response = await post(0, ref()).send({ files: [{ name: "size.txt", size: 2 }] });
    const batchId = response.body.id as string;
    const slotId = response.body.files[0].id as string;
    const claim = await claimUploadSlot(db, workspaces[0]!, batchId, slotId, {
      userId: users[0]!,
      sessionId: sessions[0]!,
    });
    if (claim.kind !== "claimed") throw new Error("Missing claim");
    const lease = {
      batchId,
      slotId,
      attemptId: claim.attemptId,
      owner: claim.owner,
      generation: claim.generation,
    };
    expect(await createUploadAttemptService(db).recordContent(lease, admit("size.txt", "a"))).toBe(
      "size_mismatch",
    );
    expect(await db.documentUploadSlot.findUniqueOrThrow({ where: { id: slotId } })).toMatchObject({
      state: "rejected",
      rejectionCode: "SIZE_MISMATCH",
    });
  });

  it("does not let an invalid retry permanently reject a previously fingerprinted slot", async () => {
    const response = await post(0, ref()).send({ files: [{ name: "retry-valid.txt", size: 1 }] });
    const batchId = response.body.id as string;
    const slotId = response.body.files[0].id as string;
    const claims = { userId: users[0]!, sessionId: sessions[0]! };
    const service = createUploadAttemptService(db);
    const first = await claimUploadSlot(db, workspaces[0]!, batchId, slotId, claims);
    if (first.kind !== "claimed") throw new Error("Missing claim");
    const lease = (claim: typeof first) => ({
      batchId,
      slotId,
      attemptId: claim.attemptId,
      owner: claim.owner,
      generation: claim.generation,
    });
    expect(await service.recordContent(lease(first), admit("retry-valid.txt", "a"))).toBe("ok");
    expect(await service.closeBeforeStorage(lease(first), "retryable")).toBe("retryable");
    const second = await claimUploadSlot(db, workspaces[0]!, batchId, slotId, claims);
    if (second.kind !== "claimed") throw new Error("Missing retry claim");
    expect(await service.closeBeforeStorage(lease(second), "INVALID_CONTENT")).toBe("conflict");
    expect((await db.documentUploadSlot.findUniqueOrThrow({ where: { id: slotId } })).state).toBe(
      "retryable",
    );
    const third = await claimUploadSlot(db, workspaces[0]!, batchId, slotId, claims);
    if (third.kind !== "claimed") throw new Error("Missing final claim");
    expect(await service.recordContent(lease(third), admit("retry-valid.txt", "a"))).toBe("ok");
    expect(await service.closeBeforeStorage(lease(third), "retryable")).toBe("retryable");
  });

  it("publishes only the matching verified object in one transaction", async () => {
    const { lease, claims, verified } = await prepareCompletion(0);
    expect(
      (
        await finalizeUpload(
          db,
          workspaces[0]!,
          claims,
          lease,
          await verifyFixture(randomUUID(), verified.objectKey),
        )
      ).kind,
    ).toBe("unverified");
    expect(await db.document.count({ where: { objectKey: verified.objectKey } })).toBe(0);
    const result = await finalizeUpload(db, workspaces[0]!, claims, lease, verified);
    expect(result.kind).toBe("stored");
    if (result.kind !== "stored") throw new Error("Missing document");
    const document = await db.document.findUniqueOrThrow({ where: { id: result.documentId } });
    expect(document).toMatchObject({
      workspaceId: workspaces[0],
      uploaderId: users[0],
      objectKey: verified.objectKey,
      byteSize: 1n,
    });
    expect(
      (await db.documentUploadSlot.findUniqueOrThrow({ where: { id: lease.slotId } })).state,
    ).toBe("stored");
  });

  it("does not publish when the uploading session is revoked before finalization", async () => {
    const { lease, claims, verified } = await prepareCompletion(2);
    await db.session.update({ where: { id: claims.sessionId }, data: { revokedAt: new Date() } });
    try {
      expect((await finalizeUpload(db, workspaces[0]!, claims, lease, verified)).kind).toBe(
        "cleanup",
      );
      expect(await db.document.count({ where: { objectKey: verified.objectKey } })).toBe(0);
      expect(
        (await db.documentUploadAttempt.findUniqueOrThrow({ where: { id: lease.attemptId } }))
          .state,
      ).toBe("cleanup");
    } finally {
      await db.session.update({ where: { id: claims.sessionId }, data: { revokedAt: null } });
    }
  });

  it("fences a cleanup worker after lease takeover without publishing the source", async () => {
    const { lease, claims, verified } = await prepareCompletion(2);
    await db.session.update({ where: { id: claims.sessionId }, data: { revokedAt: new Date() } });
    try {
      expect((await finalizeUpload(db, workspaces[0]!, claims, lease, verified)).kind).toBe(
        "cleanup",
      );
      let release!: () => void;
      let inspected!: () => void;
      const paused = new Promise<void>((resolve) => {
        inspected = resolve;
      });
      const resume = new Promise<void>((resolve) => {
        release = resolve;
      });
      let exists = true;
      let first = true;
      const storage = {
        complete: async () => "closed" as const,
        inspect: async () => {
          if (first) {
            first = false;
            inspected();
            await resume;
          }
          return exists ? { writeId: lease.attemptId, size: 1 } : null;
        },
        remove: async () => {
          exists = false;
        },
      };
      const stale = reconcileUploadCleanup(db, storage, lease);
      await paused;
      await db.documentUploadAttempt.update({
        where: { id: lease.attemptId },
        data: { leaseExpiresAt: new Date(Date.now() - 1000) },
      });
      const replacement = await claimRecoveryAttempt(db, {
        workspaceId: workspaces[0]!,
        batchId: lease.batchId,
        slotId: lease.slotId,
        attemptId: lease.attemptId,
      });
      release();
      expect(replacement).not.toBeNull();
      expect((await stale).kind).toBe("lease_lost");
      expect((await reconcileUploadCleanup(db, storage, replacement!)).kind).toBe("retryable");
      expect(await db.document.count({ where: { objectKey: verified.objectKey } })).toBe(0);
      expect(
        (await db.documentUploadAttempt.findUniqueOrThrow({ where: { id: lease.attemptId } }))
          .state,
      ).toBe("cleaned");
    } finally {
      await db.session.update({ where: { id: claims.sessionId }, data: { revokedAt: null } });
    }
  });

  it("settles a missing object only after multipart closure is confirmed", async () => {
    const { lease, verified } = await prepareCompletion(0);
    const storage = {
      complete: vi.fn(async () => "closed" as const),
      inspect: vi.fn(async () => null),
      read: vi.fn(),
      remove: vi.fn(),
    } as unknown as UploadStorage;
    expect((await reconcileCompletion(db, storage, lease)).kind).toBe("cleanup");
    expect((await reconcileUploadCleanup(db, storage, lease)).kind).toBe("retryable");
    expect(storage.complete).toHaveBeenCalledTimes(2);
    expect(storage.remove).not.toHaveBeenCalled();
    expect(await db.document.count({ where: { objectKey: verified.objectKey } })).toBe(0);
  });

  it("rechecks session expiry after waiting for the batch lock", async () => {
    const { lease, claims, verified } = await prepareCompletion(2);
    const expiresAt = Date.now() + 2000;
    await db.session.update({
      where: { id: claims.sessionId },
      data: { expiresAt: new Date(expiresAt) },
    });
    let release!: () => void;
    let signalLocked!: () => void;
    const locked = new Promise<void>((resolve) => {
      signalLocked = resolve;
    });
    const proceed = new Promise<void>((resolve) => {
      release = resolve;
    });
    const blocker = db.$transaction(
      async (tx) => {
        await tx.$queryRaw`SELECT id FROM "DocumentUploadBatch" WHERE id = ${lease.batchId}::uuid FOR UPDATE`;
        signalLocked();
        await proceed;
      },
      { timeout: 10000 },
    );
    await locked;
    const finalizing = finalizeUpload(db, workspaces[0]!, claims, lease, verified);
    try {
      await vi.waitFor(
        async () => {
          const waiting = await db.$queryRaw<{ count: bigint }[]>`
          SELECT count(*)::bigint AS count FROM pg_stat_activity
          WHERE datname = current_database() AND wait_event_type = 'Lock'
          AND query LIKE '%DocumentUploadBatch%FOR UPDATE%'`;
          expect(Number(waiting[0]?.count ?? 0)).toBeGreaterThan(0);
        },
        { timeout: 1000, interval: 20 },
      );
      await new Promise((resolve) => setTimeout(resolve, Math.max(0, expiresAt - Date.now() + 50)));
      release();
      await blocker;
      expect((await finalizing).kind).toBe("cleanup");
      expect(await db.document.count({ where: { objectKey: verified.objectKey } })).toBe(0);
    } finally {
      release();
      await blocker;
      await finalizing.catch(() => undefined);
      await db.session.update({
        where: { id: claims.sessionId },
        data: { expiresAt: new Date(Date.now() + 3_600_000) },
      });
    }
  }, 15000);

  for (const operation of ["create", "claim"] as const) {
    it(`denies ${operation} when the session expires while waiting for the upload clock`, async () => {
      const claims = { userId: users[2]!, sessionId: sessions[2]! };
      const existing = await post(2, ref()).send({ files: [{ name: "clock.txt", size: 1 }] });
      expect(existing.status).toBe(200);
      let unlock!: () => void;
      let signalLocked!: () => void;
      const locked = new Promise<void>((resolve) => {
        signalLocked = resolve;
      });
      const proceed = new Promise<void>((resolve) => {
        unlock = resolve;
      });
      const blocker = db.$transaction(
        async (tx) => {
          await tx.$queryRaw`SELECT id FROM "UploadClock" WHERE id = 1 FOR UPDATE`;
          signalLocked();
          await proceed;
        },
        { timeout: 10000 },
      );
      await locked;
      const expiresAt = Date.now() + 1500;
      await db.session.update({
        where: { id: claims.sessionId },
        data: { expiresAt: new Date(expiresAt) },
      });
      const pending =
        operation === "create"
          ? createUploadBatchService(db).create(workspaces[0]!, claims, ref(), [
              { name: "new.txt", size: 1 },
            ])
          : claimUploadSlot(
              db,
              workspaces[0]!,
              existing.body.id as string,
              existing.body.files[0].id as string,
              claims,
            );
      try {
        await vi.waitFor(
          async () => {
            const waiting = await db.$queryRaw<
              { count: bigint }[]
            >`SELECT count(*)::bigint AS count FROM pg_stat_activity WHERE datname = current_database() AND wait_event_type = 'Lock' AND query LIKE '%UPDATE "UploadClock"%'`;
            expect(Number(waiting[0]?.count ?? 0)).toBeGreaterThan(0);
          },
          { timeout: 1000, interval: 20 },
        );
        await new Promise((resolve) =>
          setTimeout(resolve, Math.max(0, expiresAt - Date.now() + 50)),
        );
        unlock();
        await blocker;
        expect((await pending).kind).toBe("denied");
      } finally {
        unlock();
        await blocker;
        await pending.catch(() => undefined);
        await db.session.update({
          where: { id: claims.sessionId },
          data: { expiresAt: new Date(Date.now() + 3_600_000) },
        });
      }
    }, 15000);
  }

  it("rechecks membership when a role changes during batch creation", async () => {
    const key = ref();
    let signalLocked!: () => void;
    let release!: () => void;
    const locked = new Promise<void>((resolve) => {
      signalLocked = resolve;
    });
    const proceed = new Promise<void>((resolve) => {
      release = resolve;
    });
    const change = db.$transaction(
      async (tx) => {
        await tx.workspaceMembership.update({
          where: { workspaceId_userId: { workspaceId: workspaces[0]!, userId: users[2]! } },
          data: { role: "Viewer" },
        });
        signalLocked();
        await proceed;
      },
      { timeout: 15000 },
    );
    await locked;
    const response = post(2, key)
      .send({ files: [{ name: "a.txt", size: 1 }] })
      .then((result) => result);
    try {
      await waitForReferenceLock(workspaces[0]!, users[2]!, key);
    } finally {
      release();
    }
    await change;
    try {
      expect((await response).status).toBe(404);
    } finally {
      await db.workspaceMembership.update({
        where: { workspaceId_userId: { workspaceId: workspaces[0]!, userId: users[2]! } },
        data: { role: "Member" },
      });
    }
  });

  it("rechecks a session revoked while batch creation waits", async () => {
    const key = ref();
    let signalLocked!: () => void;
    let release!: () => void;
    const locked = new Promise<void>((resolve) => {
      signalLocked = resolve;
    });
    const proceed = new Promise<void>((resolve) => {
      release = resolve;
    });
    const change = db.$transaction(
      async (tx) => {
        await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${users[2]!}::uuid FOR UPDATE`;
        await tx.session.update({ where: { id: sessions[2]! }, data: { revokedAt: new Date() } });
        signalLocked();
        await proceed;
      },
      { timeout: 15000 },
    );
    await locked;
    const response = post(2, key)
      .send({ files: [{ name: "a.txt", size: 1 }] })
      .then((result) => result);
    try {
      await waitForReferenceLock(workspaces[0]!, users[2]!, key);
    } finally {
      release();
    }
    await change;
    try {
      expect((await response).status).toBe(404);
    } finally {
      await db.session.update({ where: { id: sessions[2]! }, data: { revokedAt: null } });
    }
  });

  it("expires only settled batches and never turns an old retry into a new batch", async () => {
    const created = Date.now() - 31 * 24 * 60 * 60 * 1000;
    const key = ref(created);
    const batchId = randomUUID();
    const slotId = randomUUID();
    const attemptId = randomUUID();
    await db.documentUploadBatch.create({
      data: {
        id: batchId,
        workspaceId: workspaces[0]!,
        uploaderId: users[0]!,
        idempotencyKey: key,
        manifestHash: "a".repeat(64),
        expiresAt: new Date(created + UPLOAD_RETRY_WINDOW_MS),
      },
    });
    await db.documentUploadSlot.create({
      data: {
        id: slotId,
        batchId,
        workspaceId: workspaces[0]!,
        uploaderId: users[0]!,
        position: 0,
        displayName: "pending.txt",
        declaredSize: 1,
      },
    });
    await db.documentUploadAttempt.create({
      data: {
        id: attemptId,
        slotId,
        uploaderId: users[0]!,
        sessionId: sessions[0]!,
        objectKey: randomUUID(),
      },
    });
    expect(await expireUploadBatch(db, workspaces[0]!, users[0]!, key)).toBe(false);
    await db.documentUploadAttempt.update({ where: { id: attemptId }, data: { state: "cleanup" } });
    await db.documentUploadAttempt.update({ where: { id: attemptId }, data: { state: "cleaned" } });
    const [removed, replay] = await Promise.all([
      expireUploadBatch(db, workspaces[0]!, users[0]!, key),
      post(0, key).send({ files: [{ name: "pending.txt", size: 1 }] }),
    ]);
    expect(removed).toBe(true);
    expect(replay.status).toBe(410);
    expect(await db.documentUploadBatch.findUnique({ where: { id: batchId } })).toBeNull();
    expect((await post(0, key).send({ files: [{ name: "pending.txt", size: 1 }] })).status).toBe(
      410,
    );
  });

  it("does not expire a batch whose stored expiry does not match its reference", async () => {
    const key = ref(Date.now() - 31 * 24 * 60 * 60 * 1000);
    const batch = await db.documentUploadBatch.create({
      data: {
        workspaceId: workspaces[0]!,
        uploaderId: users[0]!,
        idempotencyKey: key,
        manifestHash: "b".repeat(64),
        expiresAt: new Date(0),
      },
    });
    expect(await expireUploadBatch(db, workspaces[0]!, users[0]!, key)).toBe(false);
    expect(await db.documentUploadBatch.findUnique({ where: { id: batch.id } })).not.toBeNull();
  });

  it("retains expired stored upload evidence while preserving its document", async () => {
    const created = Date.now() - 31 * 24 * 60 * 60 * 1000;
    const key = ref(created);
    const batchId = randomUUID();
    const slotId = randomUUID();
    const attemptId = randomUUID();
    const documentId = randomUUID();
    const objectKey = randomUUID();
    await db.documentUploadBatch.create({
      data: {
        id: batchId,
        workspaceId: workspaces[0]!,
        uploaderId: users[0]!,
        idempotencyKey: key,
        manifestHash: "c".repeat(64),
        expiresAt: new Date(created + UPLOAD_RETRY_WINDOW_MS),
      },
    });
    await db.documentUploadSlot.create({
      data: {
        id: slotId,
        batchId,
        workspaceId: workspaces[0]!,
        uploaderId: users[0]!,
        position: 0,
        displayName: "stored.txt",
        declaredSize: 1,
        contentHash: "d".repeat(64),
      },
    });
    await db.documentUploadAttempt.create({
      data: { id: attemptId, slotId, uploaderId: users[0]!, sessionId: sessions[0]!, objectKey },
    });
    await db.documentUploadAttempt.update({
      where: { id: attemptId },
      data: { state: "transferring", uploadId: "test-upload" },
    });
    await db.documentUploadAttempt.update({
      where: { id: attemptId },
      data: {
        state: "completing",
        completionRequested: true,
        partEtag: "test-etag",
        fingerprint: "d".repeat(64),
        byteSize: 1,
      },
    });
    await db.documentUploadAttempt.update({ where: { id: attemptId }, data: { state: "stored" } });
    await db.document.create({
      data: {
        id: documentId,
        workspaceId: workspaces[0]!,
        uploaderId: users[0]!,
        displayName: "stored.txt",
        sourceType: "TXT",
        byteSize: 1,
        objectKey,
      },
    });
    await db.documentUploadSlot.update({
      where: { id: slotId },
      data: {
        state: "stored",
        documentId,
        storedObjectKey: objectKey,
        storedAttemptId: attemptId,
        storedAttemptState: "stored",
      },
    });
    expect(await expireUploadBatch(db, workspaces[0]!, users[0]!, key)).toBe(false);
    expect(await db.documentUploadBatch.findUnique({ where: { id: batchId } })).not.toBeNull();
    expect(await db.document.findUnique({ where: { id: documentId } })).not.toBeNull();
  }, 120000);

  it("does not delete an attempt created while retention waits on its slot", async () => {
    const created = Date.now() - 31 * 24 * 60 * 60 * 1000;
    const key = ref(created);
    const batchId = randomUUID();
    const slotId = randomUUID();
    const attemptId = randomUUID();
    await db.documentUploadBatch.create({
      data: {
        id: batchId,
        workspaceId: workspaces[0]!,
        uploaderId: users[0]!,
        idempotencyKey: key,
        manifestHash: "e".repeat(64),
        expiresAt: new Date(created + UPLOAD_RETRY_WINDOW_MS),
      },
    });
    await db.documentUploadSlot.create({
      data: {
        id: slotId,
        batchId,
        workspaceId: workspaces[0]!,
        uploaderId: users[0]!,
        position: 0,
        displayName: "race.txt",
        declaredSize: 1,
      },
    });
    let signalLocked!: () => void;
    let release!: () => void;
    const locked = new Promise<void>((resolve) => {
      signalLocked = resolve;
    });
    const proceed = new Promise<void>((resolve) => {
      release = resolve;
    });
    const worker = db.$transaction(
      async (tx) => {
        await tx.$queryRaw`SELECT id FROM "DocumentUploadSlot" WHERE id = ${slotId}::uuid FOR UPDATE`;
        signalLocked();
        await proceed;
        await tx.documentUploadAttempt.create({
          data: {
            id: attemptId,
            slotId,
            uploaderId: users[0]!,
            sessionId: sessions[0]!,
            objectKey: randomUUID(),
          },
        });
      },
      { timeout: 15000 },
    );
    await locked;
    const retention = expireUploadBatch(db, workspaces[0]!, users[0]!, key);
    try {
      const name = uploadLockName(workspaces[0]!, users[0]!, key);
      let retentionHasLock = false;
      for (let i = 0; i < 100 && !retentionHasLock; i++) {
        const result = await db.$transaction(
          (tx) =>
            tx.$queryRaw<
              { acquired: boolean }[]
            >`SELECT pg_try_advisory_xact_lock(hashtextextended(${name}, 0)) AS acquired`,
        );
        retentionHasLock = result[0]?.acquired === false;
        if (!retentionHasLock) await new Promise((resolve) => setTimeout(resolve, 10));
      }
      expect(retentionHasLock).toBe(true);
      const unrelated = await post(1, ref()).send({ files: [{ name: "unrelated.txt", size: 1 }] });
      expect(unrelated.status).toBe(200);
    } finally {
      release();
    }
    await worker;
    expect(await retention).toBe(false);
    expect(await db.documentUploadAttempt.findUnique({ where: { id: attemptId } })).not.toBeNull();
    await db.documentUploadAttempt.update({ where: { id: attemptId }, data: { state: "cleanup" } });
    await db.documentUploadAttempt.update({ where: { id: attemptId }, data: { state: "cleaned" } });
    expect(await expireUploadBatch(db, workspaces[0]!, users[0]!, key)).toBe(true);
  });

  it("runs retention on startup without touching a non-expired batch", async () => {
    const created = Date.now() - 31 * 24 * 60 * 60 * 1000;
    const expired = await db.documentUploadBatch.create({
      data: {
        workspaceId: workspaces[0]!,
        uploaderId: users[0]!,
        idempotencyKey: ref(created),
        manifestHash: "f".repeat(64),
        expiresAt: new Date(created + UPLOAD_RETRY_WINDOW_MS),
      },
    });
    const current = await post(0, ref()).send({ files: [{ name: "current.txt", size: 1 }] });
    expect(current.status).toBe(200);
    const stop = createUploadRetentionRunner(db, createSilentLogger()).start();
    try {
      await vi.waitFor(
        async () => {
          expect(await db.documentUploadBatch.findUnique({ where: { id: expired.id } })).toBeNull();
        },
        { timeout: 5000 },
      );
      expect(
        await db.documentUploadBatch.findUnique({ where: { id: current.body.id } }),
      ).not.toBeNull();
    } finally {
      await stop();
    }
  });

  it("recovers an expired incomplete attempt on startup", async () => {
    const response = await post(0, ref()).send({ files: [{ name: "recover.txt", size: 1 }] });
    expect(response.status).toBe(200);
    const batchId = response.body.id as string;
    const slotId = response.body.files[0].id as string;
    const claim = await claimUploadSlot(db, workspaces[0]!, batchId, slotId, {
      userId: users[0]!,
      sessionId: sessions[0]!,
    });
    if (claim.kind !== "claimed") throw new Error("Missing claim");
    await db.documentUploadAttempt.update({
      where: { id: claim.attemptId },
      data: { leaseExpiresAt: new Date(Date.now() - 1000) },
    });
    const storage = { abort: vi.fn(), isClosed: vi.fn() } as unknown as UploadStorage;
    const stop = createUploadRecoveryRunner(db, storage, createSilentLogger()).start();
    try {
      await vi.waitFor(
        async () => {
          expect(
            (await db.documentUploadSlot.findUniqueOrThrow({ where: { id: slotId } })).state,
          ).toBe("retryable");
        },
        { timeout: 5000 },
      );
      expect(
        (await db.documentUploadAttempt.findUniqueOrThrow({ where: { id: claim.attemptId } }))
          .state,
      ).toBe("cleaned");
      expect(storage.abort).not.toHaveBeenCalled();
    } finally {
      await stop();
    }
  });

  it("limits a status-triggered scan to the authorized batch", async () => {
    const slots: { batchId: string; slotId: string }[] = [];
    for (const workspaceId of workspaces) {
      const response = await post(0, ref(), workspaceId).send({
        files: [{ name: "scope.txt", size: 1 }],
      });
      expect(response.status).toBe(200);
      const batchId = response.body.id as string;
      const slotId = response.body.files[0].id as string;
      const claim = await claimUploadSlot(db, workspaceId, batchId, slotId, {
        userId: users[0]!,
        sessionId: sessions[0]!,
      });
      if (claim.kind !== "claimed") throw new Error("Missing claim");
      await db.documentUploadAttempt.update({
        where: { id: claim.attemptId },
        data: { leaseExpiresAt: new Date(Date.now() - 1000) },
      });
      slots.push({ batchId, slotId });
    }
    const runner = createUploadRecoveryRunner(db, {} as UploadStorage, createSilentLogger());
    runner.requestScan(workspaces[0]!, slots[0]!.batchId);
    await vi.waitFor(
      async () => {
        expect(
          (await db.documentUploadSlot.findUniqueOrThrow({ where: { id: slots[0]!.slotId } }))
            .state,
        ).toBe("retryable");
      },
      { timeout: 5000 },
    );
    expect(
      (await db.documentUploadSlot.findUniqueOrThrow({ where: { id: slots[1]!.slotId } })).state,
    ).toBe("uploading");
    runner.requestScan(workspaces[1]!, slots[1]!.batchId);
    await vi.waitFor(
      async () => {
        expect(
          (await db.documentUploadSlot.findUniqueOrThrow({ where: { id: slots[1]!.slotId } }))
            .state,
        ).toBe("retryable");
      },
      { timeout: 5000 },
    );
  });

  it("runs a queued status scan after a slow global scan", async () => {
    const first = await post(0, ref()).send({ files: [{ name: "held.txt", size: 1 }] });
    expect(first.status).toBe(200);
    const firstBatch = first.body.id as string;
    const firstSlot = first.body.files[0].id as string;
    const claims = { userId: users[0]!, sessionId: sessions[0]! };
    const claim = await claimUploadSlot(db, workspaces[0]!, firstBatch, firstSlot, claims);
    if (claim.kind !== "claimed") throw new Error("Missing claim");
    const lease = {
      batchId: firstBatch,
      slotId: firstSlot,
      attemptId: claim.attemptId,
      owner: claim.owner,
      generation: claim.generation,
    };
    const service = createUploadAttemptService(db);
    expect(await service.recordContent(lease, admit("held.txt", "x"))).toBe("ok");
    expect(await service.recordUploadId(lease, "synthetic-upload")).toBe(true);
    await db.documentUploadAttempt.update({
      where: { id: claim.attemptId },
      data: { leaseExpiresAt: new Date(Date.now() - 1000) },
    });
    let entered!: () => void;
    let release!: () => void;
    const blocked = new Promise<void>((resolve) => {
      entered = resolve;
    });
    const proceed = new Promise<void>((resolve) => {
      release = resolve;
    });
    const storage = {
      isClosed: vi.fn(async () => {
        entered();
        await proceed;
        return true;
      }),
    } as unknown as UploadStorage;
    const scan = vi.spyOn(db.documentUploadAttempt, "findMany");
    const runner = createUploadRecoveryRunner(db, storage, createSilentLogger());
    const stop = runner.start();
    try {
      await blocked;
      const second = await post(0, ref(), workspaces[1]).send({
        files: [{ name: "queued.txt", size: 1 }],
      });
      expect(second.status).toBe(200);
      const batchId = second.body.id as string;
      const slotId = second.body.files[0].id as string;
      const secondClaim = await claimUploadSlot(db, workspaces[1]!, batchId, slotId, claims);
      if (secondClaim.kind !== "claimed") throw new Error("Missing second claim");
      await db.documentUploadAttempt.update({
        where: { id: secondClaim.attemptId },
        data: { leaseExpiresAt: new Date(Date.now() - 1000) },
      });
      runner.requestScan(workspaces[1]!, batchId);
      runner.requestMaintenance();
      release();
      await vi.waitFor(
        async () => {
          expect(
            (await db.documentUploadSlot.findUniqueOrThrow({ where: { id: slotId } })).state,
          ).toBe("retryable");
        },
        { timeout: 5000 },
      );
      expect(scan.mock.calls[1]?.[0]?.where).toMatchObject({
        slot: { workspaceId: workspaces[1], batchId },
      });
    } finally {
      release();
      await stop();
      scan.mockRestore();
    }
  });

  it("coordinates competing recovery scans and backs off a provider failure", async () => {
    const response = await post(0, ref()).send({ files: [{ name: "backoff.txt", size: 1 }] });
    expect(response.status).toBe(200);
    const batchId = response.body.id as string;
    const slotId = response.body.files[0].id as string;
    const claim = await claimUploadSlot(db, workspaces[0]!, batchId, slotId, {
      userId: users[0]!,
      sessionId: sessions[0]!,
    });
    if (claim.kind !== "claimed") throw new Error("Missing claim");
    const lease = {
      batchId,
      slotId,
      attemptId: claim.attemptId,
      owner: claim.owner,
      generation: claim.generation,
    };
    const service = createUploadAttemptService(db);
    expect(await service.recordContent(lease, admit("backoff.txt", "x"))).toBe("ok");
    expect(await service.recordUploadId(lease, "synthetic-upload")).toBe(true);
    await db.documentUploadAttempt.update({
      where: { id: claim.attemptId },
      data: { leaseExpiresAt: new Date(Date.now() - 1000) },
    });
    const storage = {
      isClosed: vi.fn(async () => false),
      abort: vi.fn(async () => {
        throw new Error("unavailable");
      }),
    } as unknown as UploadStorage;
    const stopFirst = createUploadRecoveryRunner(db, storage, createSilentLogger()).start();
    const stopSecond = createUploadRecoveryRunner(db, storage, createSilentLogger()).start();
    try {
      await vi.waitFor(
        async () => {
          const row = await db.documentUploadAttempt.findUniqueOrThrow({
            where: { id: claim.attemptId },
          });
          expect(row.retryCount).toBe(1);
          expect(row.nextRetryAt!.getTime()).toBeGreaterThan(Date.now());
        },
        { timeout: 5000 },
      );
      expect(storage.abort).toHaveBeenCalledTimes(1);
    } finally {
      await stopFirst();
      await stopSecond();
    }
  });
});
