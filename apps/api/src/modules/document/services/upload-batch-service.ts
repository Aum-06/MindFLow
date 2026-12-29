import { createHash, randomUUID } from "node:crypto";
import type { createDatabase } from "@mindflow/database";
import type { SessionClaims } from "../../auth/security/tokens.js";
import { permitsWorkspaceAction } from "../../workspace/policies/workspace-policy.js";
import { validateUploadReference } from "../validation/upload-idempotency.js";
import { MAX_UPLOAD_BYTES } from "../validation/read-upload.js";
import { uploadLockName } from "./upload-lock.js";
import { uploadTransaction } from "./upload-transaction.js";

type Database = ReturnType<typeof createDatabase>;
type FileManifest = { name: string; size: number }[];

function admissionError(file: FileManifest[number]): string | null {
  if (file.size === 0) return "EMPTY_FILE";
  if (file.size > MAX_UPLOAD_BYTES) return "FILE_TOO_LARGE";
  if (!/\.(pdf|docx|txt|md|markdown)$/i.test(file.name)) return "UNSUPPORTED_TYPE";
  return null;
}

const safeSlotSelection = {
  id: true,
  position: true,
  displayName: true,
  declaredSize: true,
  state: true,
  rejectionCode: true,
  documentId: true,
} as const;

export function createUploadBatchService(database: Database) {
  return {
    async create(
      workspaceId: string,
      claims: SessionClaims,
      reference: string,
      files: FileManifest,
    ) {
      const hash = createHash("sha256").update(JSON.stringify(files)).digest("hex");
      return uploadTransaction(database, async (tx) => {
        await tx.$executeRaw`SET LOCAL lock_timeout = '3s'`;
        // Retention must use this same lock and validate the database clock after locking.
        const lockName = uploadLockName(workspaceId, claims.userId, reference);
        await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtextextended(${lockName}, 0))::text`;
        // Match the lock order used by session revocation: user, then session.
        const users = await tx.$queryRaw<{ id: string }[]>`
          SELECT id FROM "User" WHERE id = ${claims.userId}::uuid AND status = 'active' FOR UPDATE`;
        const sessions = await tx.$queryRaw<{ id: string; expiresAt: Date }[]>`
          SELECT id, "expiresAt" FROM "Session" WHERE id = ${claims.sessionId}::uuid
            AND "userId" = ${claims.userId}::uuid AND "revokedAt" IS NULL
            AND "expiresAt" > clock_timestamp() FOR UPDATE`;
        const members = await tx.$queryRaw<{ role: string }[]>`
          SELECT role::text AS role FROM "WorkspaceMembership"
          WHERE "workspaceId" = ${workspaceId}::uuid AND "userId" = ${claims.userId}::uuid FOR SHARE`;
        if (
          !users.length ||
          !sessions.length ||
          !permitsWorkspaceAction(members[0]?.role ?? "", "uploadDocument")
        )
          return { kind: "denied" } as const;

        const clock = await tx.$queryRaw<
          { now: Date; wall: Date }[]
        >`UPDATE "UploadClock" SET "highWater" = GREATEST("highWater", clock_timestamp()) WHERE id = 1 RETURNING "highWater" AS now, clock_timestamp() AS wall`;
        const now = clock[0]?.now;
        if (!now) throw new Error("Database clock unavailable");
        if (!clock[0]?.wall || sessions[0]!.expiresAt <= clock[0].wall)
          return { kind: "denied" } as const;
        const valid = validateUploadReference(reference, now.getTime());
        if (valid.kind !== "valid") return { kind: valid.kind } as const;

        const existing = await tx.documentUploadBatch.findUnique({
          where: {
            workspaceId_uploaderId_idempotencyKey: {
              workspaceId,
              uploaderId: claims.userId,
              idempotencyKey: reference,
            },
          },
          include: { slots: { select: safeSlotSelection, orderBy: { position: "asc" } } },
        });
        if (existing) {
          if (existing.manifestHash !== hash) return { kind: "conflict" } as const;
          return { kind: "ok", batch: existing } as const;
        }
        const id = randomUUID();
        await tx.documentUploadBatch.create({
          data: {
            id,
            workspaceId,
            uploaderId: claims.userId,
            idempotencyKey: reference,
            manifestHash: hash,
            expiresAt: valid.expiresAt,
          },
        });
        await tx.documentUploadSlot.createMany({
          data: files.map((file, position) => {
            const rejectionCode = admissionError(file);
            return {
              id: randomUUID(),
              batchId: id,
              workspaceId,
              uploaderId: claims.userId,
              position,
              displayName: file.name,
              declaredSize: file.size,
              state: rejectionCode ? ("rejected" as const) : ("pending" as const),
              rejectionCode,
            };
          }),
        });
        const batch = await tx.documentUploadBatch.findUniqueOrThrow({
          where: { id },
          include: { slots: { select: safeSlotSelection, orderBy: { position: "asc" } } },
        });
        return { kind: "ok", batch } as const;
      });
    },

    async status(workspaceId: string, batchId: string, claims: SessionClaims) {
      return uploadTransaction(database, async (tx) => {
        await tx.$executeRaw`SET LOCAL lock_timeout = '3s'`;
        const users = await tx.$queryRaw<
          { id: string }[]
        >`SELECT id FROM "User" WHERE id = ${claims.userId}::uuid AND status = 'active' FOR UPDATE`;
        const sessions = await tx.$queryRaw<
          { expiresAt: Date }[]
        >`SELECT "expiresAt" FROM "Session" WHERE id = ${claims.sessionId}::uuid AND "userId" = ${claims.userId}::uuid AND "revokedAt" IS NULL FOR UPDATE`;
        if (!users.length || !sessions.length) return null;
        const members = await tx.$queryRaw<
          { role: string }[]
        >`SELECT role::text AS role FROM "WorkspaceMembership" WHERE "workspaceId" = ${workspaceId}::uuid AND "userId" = ${claims.userId}::uuid FOR SHARE`;
        const role = members[0]?.role ?? "";
        if (!permitsWorkspaceAction(role, "read")) return null;
        const batch = await tx.documentUploadBatch.findFirst({
          where: {
            id: batchId,
            workspaceId,
            uploaderId: claims.userId,
            workspace: { memberships: { some: { userId: claims.userId } } },
          },
          include: { slots: { select: safeSlotSelection, orderBy: { position: "asc" } } },
        });
        const clock = await tx.$queryRaw<{ now: Date }[]>`SELECT clock_timestamp() AS now`;
        if (!clock[0] || sessions[0]!.expiresAt <= clock[0].now) return null;
        return batch ? { batch, canUpload: permitsWorkspaceAction(role, "uploadDocument") } : null;
      });
    },
  };
}
