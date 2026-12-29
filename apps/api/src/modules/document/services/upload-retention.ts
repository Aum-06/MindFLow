import { uploadTransaction } from "./upload-transaction.js";
import type { createDatabase } from "@mindflow/database";
import { validateUploadReference } from "../validation/upload-idempotency.js";
import { uploadLockName } from "./upload-lock.js";

/** Remove only expired, fully settled upload metadata; stored documents remain untouched. */
export async function expireUploadBatch(
  database: ReturnType<typeof createDatabase>,
  workspaceId: string,
  userId: string,
  reference: string,
): Promise<boolean> {
  return uploadTransaction(database, async (tx) => {
    await tx.$executeRaw`SET LOCAL lock_timeout = '3s'`;
    const lockName = uploadLockName(workspaceId, userId, reference);
    await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtextextended(${lockName}, 0))::text`;
    const candidate = await tx.documentUploadBatch.findUnique({
      where: {
        workspaceId_uploaderId_idempotencyKey: {
          workspaceId,
          uploaderId: userId,
          idempotencyKey: reference,
        },
      },
      select: { id: true },
    });
    if (!candidate) return false;
    // Inserts into slots/attempts take FK key-share locks. Lock parents first, then
    // children, so no uninspected in-flight attempt can appear during deletion.
    await tx.$queryRaw`SELECT id FROM "DocumentUploadBatch" WHERE id = ${candidate.id}::uuid FOR UPDATE`;
    await tx.$queryRaw`SELECT id FROM "DocumentUploadSlot" WHERE "batchId" = ${candidate.id}::uuid ORDER BY id FOR UPDATE`;
    await tx.$queryRaw`SELECT a.id FROM "DocumentUploadAttempt" a JOIN "DocumentUploadSlot" s ON s.id = a."slotId" WHERE s."batchId" = ${candidate.id}::uuid ORDER BY a.id FOR UPDATE OF a`;
    const clock = await tx.$queryRaw<
      { now: Date }[]
    >`UPDATE "UploadClock" SET "highWater" = GREATEST("highWater", clock_timestamp()) WHERE id = 1 RETURNING "highWater" AS now`;
    const now = clock[0]?.now;
    if (!now) throw new Error("Database clock unavailable");
    const ref = validateUploadReference(reference, now.getTime());
    if (ref.kind !== "expired") return false;
    const batch = await tx.documentUploadBatch.findUnique({
      where: { id: candidate.id },
      include: { slots: { include: { attempts: { select: { id: true, state: true } } } } },
    });
    if (!batch || batch.expiresAt.getTime() !== ref.expiresAt.getTime()) return false;
    for (const slot of batch.slots) {
      for (const attempt of slot.attempts) {
        if (attempt.state === "cleaned") continue;
        if (
          attempt.state !== "stored" ||
          slot.state !== "stored" ||
          slot.storedAttemptId !== attempt.id
        )
          return false;
      }
      if (
        slot.state === "stored" &&
        !slot.attempts.some(
          (attempt) => attempt.id === slot.storedAttemptId && attempt.state === "stored",
        )
      )
        return false;
    }
    // The cycle between stored slot and attempt is deliberately broken inside this transaction.
    await tx.documentUploadSlot.updateMany({
      where: { batchId: batch.id, state: "stored" },
      data: {
        state: "pending",
        documentId: null,
        storedObjectKey: null,
        storedAttemptId: null,
        storedAttemptState: null,
      },
    });
    const expectedAttempts = batch.slots.reduce((count, slot) => count + slot.attempts.length, 0);
    const deleted = await tx.documentUploadAttempt.deleteMany({
      where: { slot: { batchId: batch.id }, state: { in: ["stored", "cleaned"] } },
    });
    if (deleted.count !== expectedAttempts) throw new Error("Upload retention state changed");
    await tx.documentUploadSlot.deleteMany({ where: { batchId: batch.id } });
    await tx.documentUploadBatch.delete({ where: { id: batch.id } });
    return true;
  });
}
