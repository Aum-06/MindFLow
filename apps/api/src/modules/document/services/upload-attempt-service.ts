import { uploadTransaction } from "./upload-transaction.js";
import type { createDatabase } from "@mindflow/database";
import { isAdmittedUpload, type AdmittedUpload } from "../validation/content-admission.js";

type Database = ReturnType<typeof createDatabase>;
type Transaction = Parameters<Parameters<Database["$transaction"]>[0]>[0];
export type UploadLease = {
  batchId: string;
  slotId: string;
  attemptId: string;
  owner: string;
  generation: number;
};

export async function lockFencedAttempt(
  tx: Transaction,
  lease: UploadLease,
  allowedSlotStates: ("uploading" | "reconciling")[] = ["uploading"],
) {
  await tx.$executeRaw`SET LOCAL lock_timeout = '3s'`;
  // Dependencies preserve batch → slot → attempt lock order in one database round trip.
  await tx.$queryRaw`
    WITH batch AS MATERIALIZED (
      SELECT id FROM "DocumentUploadBatch" WHERE id = ${lease.batchId}::uuid FOR UPDATE
    ), slot AS MATERIALIZED (
      SELECT id FROM "DocumentUploadSlot"
      WHERE id = ${lease.slotId}::uuid AND "batchId" IN (SELECT id FROM batch) FOR UPDATE
    )
    SELECT id FROM "DocumentUploadAttempt"
    WHERE id = ${lease.attemptId}::uuid AND "slotId" IN (SELECT id FROM slot) FOR UPDATE`;
  const attempt = await tx.documentUploadAttempt.findFirst({
    where: { id: lease.attemptId, slotId: lease.slotId, slot: { batchId: lease.batchId } },
    include: { slot: true },
  });
  const clock = await tx.$queryRaw<{ now: Date }[]>`SELECT clock_timestamp() AS now`;
  const now = clock[0]?.now;
  if (!now) throw new Error("Database clock unavailable");
  if (
    !attempt ||
    attempt.leaseOwner !== lease.owner ||
    attempt.leaseGeneration !== lease.generation ||
    !attempt.leaseExpiresAt ||
    attempt.leaseExpiresAt <= now ||
    !allowedSlotStates.some((state) => state === attempt.slot.state)
  )
    return null;
  return attempt;
}

export function createUploadAttemptService(database: Database) {
  return {
    async closeBeforeStorage(
      lease: UploadLease,
      outcome: "retryable" | "EMPTY_FILE" | "FILE_TOO_LARGE" | "INVALID_CONTENT",
    ) {
      return uploadTransaction(database, async (tx) => {
        const attempt = await lockFencedAttempt(tx, lease);
        if (!attempt || attempt.state !== "initiating" || attempt.uploadId)
          return "lease_lost" as const;
        const conflict = outcome !== "retryable" && attempt.slot.contentHash !== null;
        await tx.documentUploadAttempt.update({
          where: { id: attempt.id },
          data: { state: "cleanup" },
        });
        await tx.documentUploadAttempt.update({
          where: { id: attempt.id },
          data: { state: "cleaned" },
        });
        await tx.documentUploadSlot.update({
          where: { id: lease.slotId },
          data: {
            state: outcome === "retryable" || conflict ? "retryable" : "rejected",
            rejectionCode: outcome === "retryable" || conflict ? null : outcome,
          },
        });
        return conflict
          ? ("conflict" as const)
          : outcome === "retryable"
            ? ("retryable" as const)
            : ("rejected" as const);
      });
    },
    async recordContent(lease: UploadLease, admitted: AdmittedUpload) {
      if (!isAdmittedUpload(admitted)) throw new Error("Upload content has not been admitted");
      const { fingerprint: hash, size } = admitted;
      return uploadTransaction(database, async (tx) => {
        const attempt = await lockFencedAttempt(tx, lease);
        if (!attempt || attempt.state !== "initiating") return "lease_lost" as const;
        if (
          attempt.slot.displayName !== admitted.name ||
          (attempt.slot.contentHash && attempt.slot.contentHash !== hash) ||
          (attempt.fingerprint &&
            (attempt.fingerprint !== hash || attempt.byteSize !== BigInt(size)))
        ) {
          // No provider call has happened, so this attempt is safe to close.
          await tx.documentUploadAttempt.update({
            where: { id: attempt.id },
            data: { state: "cleanup" },
          });
          await tx.documentUploadAttempt.update({
            where: { id: attempt.id },
            data: { state: "cleaned" },
          });
          await tx.documentUploadSlot.update({
            where: { id: lease.slotId },
            data: { state: "retryable" },
          });
          return "conflict" as const;
        }
        if (attempt.slot.declaredSize !== BigInt(size)) {
          await tx.documentUploadAttempt.update({
            where: { id: attempt.id },
            data: { state: "cleanup" },
          });
          await tx.documentUploadAttempt.update({
            where: { id: attempt.id },
            data: { state: "cleaned" },
          });
          await tx.documentUploadSlot.update({
            where: { id: lease.slotId },
            data: { state: "rejected", rejectionCode: "SIZE_MISMATCH" },
          });
          return "size_mismatch" as const;
        }
        await tx.documentUploadSlot.update({
          where: { id: lease.slotId },
          data: { contentHash: hash },
        });
        await tx.documentUploadAttempt.update({
          where: { id: attempt.id },
          data: { fingerprint: hash, byteSize: size },
        });
        return "ok" as const;
      });
    },
    async recordUploadId(lease: UploadLease, uploadId: string) {
      if (!uploadId || uploadId.length > 2048) throw new Error("Invalid provider upload ID");
      return uploadTransaction(database, async (tx) => {
        const attempt = await lockFencedAttempt(tx, lease);
        if (!attempt || attempt.state !== "initiating" || !attempt.fingerprint || !attempt.byteSize)
          return false;
        await tx.documentUploadAttempt.update({
          where: { id: attempt.id },
          data: { state: "transferring", uploadId },
        });
        return true;
      });
    },
    async recordCompletion(lease: UploadLease, etag: string) {
      if (!etag || etag.length > 256) throw new Error("Invalid provider part ETag");
      return uploadTransaction(database, async (tx) => {
        const attempt = await lockFencedAttempt(tx, lease);
        if (
          !attempt ||
          attempt.state !== "transferring" ||
          !attempt.uploadId ||
          !attempt.fingerprint ||
          !attempt.byteSize
        )
          return false;
        await tx.documentUploadAttempt.update({
          where: { id: attempt.id },
          data: { state: "completing", partEtag: etag, completionRequested: true },
        });
        return true;
      });
    },
    async loadCompletionIntent(lease: UploadLease) {
      return uploadTransaction(database, async (tx) => {
        const attempt = await lockFencedAttempt(tx, lease, ["uploading", "reconciling"]);
        if (
          !attempt ||
          !["completing", "reconciling"].includes(attempt.state) ||
          !attempt.completionRequested ||
          !attempt.uploadId ||
          !attempt.partEtag ||
          !attempt.fingerprint ||
          !attempt.byteSize ||
          attempt.slot.contentHash !== attempt.fingerprint
        )
          return null;
        return {
          workspaceId: attempt.slot.workspaceId,
          claims: { userId: attempt.uploaderId, sessionId: attempt.sessionId },
          expected: {
            writeId: attempt.id,
            objectKey: attempt.objectKey,
            uploadId: attempt.uploadId,
            partEtag: attempt.partEtag,
            fingerprint: attempt.fingerprint,
            size: Number(attempt.byteSize),
          },
        };
      });
    },
  };
}
