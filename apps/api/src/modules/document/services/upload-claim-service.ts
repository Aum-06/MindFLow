import { randomUUID } from "node:crypto";
import type { createDatabase } from "@mindflow/database";
import type { SessionClaims } from "../../auth/security/tokens.js";
import { permitsWorkspaceAction } from "../../workspace/policies/workspace-policy.js";
import { validateUploadReference } from "../validation/upload-idempotency.js";
import { uploadTransaction } from "./upload-transaction.js";

const LEASE_MS = 5 * 60 * 1000;

/** Claims are persisted before any provider operation is allowed to begin. */
export async function claimUploadSlot(
  database: ReturnType<typeof createDatabase>,
  workspaceId: string,
  batchId: string,
  slotId: string,
  claims: SessionClaims,
) {
  return uploadTransaction(database, async (tx) => {
    await tx.$executeRaw`SET LOCAL lock_timeout = '3s'`;
    // Keep the same order as revocation, then lock batch -> slot -> attempt.
    const users = await tx.$queryRaw<{ id: string }[]>`
      SELECT id FROM "User" WHERE id = ${claims.userId}::uuid AND status = 'active' FOR UPDATE`;
    const sessions = await tx.$queryRaw<{ id: string; expiresAt: Date }[]>`
      SELECT id, "expiresAt" FROM "Session" WHERE id = ${claims.sessionId}::uuid AND "userId" = ${claims.userId}::uuid
      AND "revokedAt" IS NULL AND "expiresAt" > clock_timestamp() FOR UPDATE`;
    const members = await tx.$queryRaw<{ role: string }[]>`
      SELECT role::text AS role FROM "WorkspaceMembership"
      WHERE "workspaceId" = ${workspaceId}::uuid AND "userId" = ${claims.userId}::uuid FOR SHARE`;
    if (
      !users.length ||
      !sessions.length ||
      !permitsWorkspaceAction(members[0]?.role ?? "", "uploadDocument")
    )
      return { kind: "denied" } as const;
    const batches = await tx.$queryRaw<{ id: string; idempotencyKey: string; expiresAt: Date }[]>`
      SELECT id, "idempotencyKey", "expiresAt" FROM "DocumentUploadBatch"
      WHERE id = ${batchId}::uuid AND "workspaceId" = ${workspaceId}::uuid
      AND "uploaderId" = ${claims.userId}::uuid FOR UPDATE`;
    const batch = batches[0];
    if (!batch) return { kind: "denied" } as const;
    const slots = await tx.$queryRaw<{ id: string }[]>`
      SELECT id FROM "DocumentUploadSlot" WHERE id = ${slotId}::uuid AND "batchId" = ${batchId}::uuid FOR UPDATE`;
    if (!slots.length) return { kind: "denied" } as const;
    const clock = await tx.$queryRaw<{ now: Date; wall: Date }[]>`
      UPDATE "UploadClock" SET "highWater" = GREATEST("highWater", clock_timestamp()) WHERE id = 1
      RETURNING "highWater" AS now, clock_timestamp() AS wall`;
    if (!clock[0]) throw new Error("Database clock unavailable");
    if (sessions[0]!.expiresAt <= clock[0].wall) return { kind: "denied" } as const;
    const ref = validateUploadReference(batch.idempotencyKey, clock[0].now.getTime());
    if (ref.kind !== "valid" || ref.expiresAt.getTime() !== batch.expiresAt.getTime())
      return { kind: "expired" } as const;
    const slot = await tx.documentUploadSlot.findUniqueOrThrow({ where: { id: slotId } });
    if (slot.state === "deleted") return { kind: "deleted" } as const;
    if (slot.state === "stored")
      return {
        kind: "stored",
        documentId: slot.documentId,
        contentHash: slot.contentHash,
      } as const;
    if (slot.state === "rejected") return { kind: "rejected", reason: slot.rejectionCode } as const;
    if (slot.state !== "pending" && slot.state !== "retryable") return { kind: "busy" } as const;
    const live = await tx.documentUploadAttempt.findFirst({
      where: { slotId, state: { not: "cleaned" } },
      select: { id: true },
    });
    if (live) return { kind: "busy" } as const;
    const attemptId = randomUUID();
    const owner = randomUUID();
    const objectKey = `sources/${randomUUID()}`;
    await tx.documentUploadAttempt.create({
      data: {
        id: attemptId,
        slotId,
        uploaderId: claims.userId,
        sessionId: claims.sessionId,
        objectKey,
        leaseOwner: owner,
        leaseGeneration: 1,
        leaseExpiresAt: new Date(clock[0].wall.getTime() + LEASE_MS),
      },
    });
    await tx.documentUploadSlot.update({ where: { id: slotId }, data: { state: "uploading" } });
    return {
      kind: "claimed",
      attemptId,
      owner,
      generation: 1,
      objectKey,
      contentHash: slot.contentHash,
      displayName: slot.displayName,
      declaredSize: slot.declaredSize,
    } as const;
  });
}
