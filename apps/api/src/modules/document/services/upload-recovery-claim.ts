import { uploadTransaction } from "./upload-transaction.js";
import { randomUUID } from "node:crypto";
import type { createDatabase } from "@mindflow/database";
import type { UploadLease } from "./upload-attempt-service.js";

const RECOVERY_LEASE_MS = 5 * 60 * 1000;

/** Claim one scoped expired attempt. Provider work happens only after this transaction commits. */
export async function claimRecoveryAttempt(
  database: ReturnType<typeof createDatabase>,
  scope: { workspaceId: string; batchId: string; slotId: string; attemptId: string },
): Promise<UploadLease | null> {
  return uploadTransaction(database, async (tx) => {
    await tx.$executeRaw`SET LOCAL lock_timeout = '3s'`;
    // Match retention's parent-to-child locking order. SKIP LOCKED avoids competing workers waiting.
    const batch = await tx.$queryRaw<{ id: string }[]>`
      SELECT id FROM "DocumentUploadBatch" WHERE id = ${scope.batchId}::uuid
      AND "workspaceId" = ${scope.workspaceId}::uuid FOR UPDATE SKIP LOCKED`;
    if (!batch.length) return null;
    const slot = await tx.$queryRaw<{ id: string }[]>`
      SELECT id FROM "DocumentUploadSlot" WHERE id = ${scope.slotId}::uuid
      AND "batchId" = ${scope.batchId}::uuid FOR UPDATE SKIP LOCKED`;
    if (!slot.length) return null;
    const row = await tx.$queryRaw<{ id: string }[]>`
      SELECT id FROM "DocumentUploadAttempt" WHERE id = ${scope.attemptId}::uuid
      AND "slotId" = ${scope.slotId}::uuid FOR UPDATE SKIP LOCKED`;
    if (!row.length) return null;
    const attempt = await tx.documentUploadAttempt.findUnique({
      where: { id: scope.attemptId },
      include: { slot: true },
    });
    const clock = await tx.$queryRaw<{ now: Date }[]>`SELECT clock_timestamp() AS now`;
    const now = clock[0]?.now;
    if (!now) throw new Error("Database clock unavailable");
    if (
      !attempt ||
      !["initiating", "transferring", "completing", "reconciling", "cleanup"].includes(
        attempt.state,
      ) ||
      !["uploading", "reconciling"].includes(attempt.slot.state) ||
      (attempt.leaseExpiresAt && attempt.leaseExpiresAt > now) ||
      (attempt.nextRetryAt && attempt.nextRetryAt > now)
    )
      return null;
    const owner = randomUUID();
    const generation = attempt.leaseGeneration + 1;
    await tx.documentUploadAttempt.update({
      where: { id: attempt.id },
      data: {
        state: attempt.state === "cleanup" ? "cleanup" : "reconciling",
        leaseOwner: owner,
        leaseGeneration: generation,
        leaseExpiresAt: new Date(now.getTime() + RECOVERY_LEASE_MS),
        nextRetryAt: null,
      },
    });
    await tx.documentUploadSlot.update({
      where: { id: scope.slotId },
      data: { state: "reconciling" },
    });
    return {
      batchId: scope.batchId,
      slotId: scope.slotId,
      attemptId: scope.attemptId,
      owner,
      generation,
    };
  });
}
