import { randomUUID } from "node:crypto";
import type { createDatabase } from "@mindflow/database";
import type { UploadStorage } from "../storage/upload-storage.js";
import { uploadTransaction } from "./upload-transaction.js";

type Database = ReturnType<typeof createDatabase>;
type Lease = {
  workspaceId: string;
  documentId: string;
  owner: string;
  generation: number;
  key: string;
  writeId: string;
  completion: { uploadId: string; etag: string } | null;
};
const LEASE_MS = 5 * 60_000;

/** Claim only a job whose live document and retained upload identity still match. */
export async function claimDeletion(
  database: Database,
  workspaceId: string,
  documentId: string,
): Promise<Lease | null> {
  return uploadTransaction(database, async (tx) => {
    await tx.$executeRaw`SET LOCAL lock_timeout = '3s'`;
    const locked = await tx.$queryRaw<
      { documentId: string }[]
    >`SELECT "documentId" FROM "DocumentDeletionJob" WHERE "documentId" = ${documentId}::uuid AND "workspaceId" = ${workspaceId}::uuid FOR UPDATE SKIP LOCKED`;
    if (!locked.length) return null;
    const job = await tx.documentDeletionJob.findUnique({
      where: { documentId },
      include: { document: true },
    });
    const clock = await tx.$queryRaw<{ now: Date }[]>`SELECT clock_timestamp() AS now`;
    const now = clock[0]?.now;
    if (!now) throw new Error("Database clock unavailable");
    if (
      !job ||
      job.workspaceId !== workspaceId.toLowerCase() ||
      job.state === "complete" ||
      !job.objectKey ||
      !job.document ||
      job.document.id !== documentId.toLowerCase() ||
      job.document.workspaceId !== workspaceId.toLowerCase() ||
      job.document.objectKey !== job.objectKey ||
      !job.document.deletionRequestedAt ||
      (job.leaseExpiresAt && job.leaseExpiresAt > now) ||
      (job.nextRetryAt && job.nextRetryAt > now)
    )
      return null;
    const proofs = await tx.$queryRaw<
      { writeId: string; uploadId: string; partEtag: string }[]
    >`SELECT "writeId", "uploadId", "partEtag" FROM "DocumentSourceProof" WHERE "documentId" = ${documentId}::uuid AND "workspaceId" = ${workspaceId}::uuid`;
    let proof = proofs[0];
    const attempt = await tx.documentUploadAttempt.findUnique({
      where: { objectKey: job.objectKey },
      include: { slot: true },
    });
    // An older API instance may have published after the migration backfill.
    // Recover proof only from the still-linked, scoped stored attempt.
    if (
      !proof &&
      attempt &&
      attempt.slot.workspaceId === workspaceId.toLowerCase() &&
      attempt.slot.deletedDocumentId === documentId.toLowerCase() &&
      attempt.slot.state === "deleted" &&
      attempt.slot.storedAttemptId === attempt.id &&
      attempt.state === "stored" &&
      attempt.uploadId &&
      attempt.partEtag
    ) {
      await tx.$executeRaw`INSERT INTO "DocumentSourceProof" ("documentId", "workspaceId", "writeId", "uploadId", "partEtag") VALUES (${documentId}::uuid, ${workspaceId}::uuid, ${attempt.id}::uuid, ${attempt.uploadId}, ${attempt.partEtag})`;
      proof = { writeId: attempt.id, uploadId: attempt.uploadId, partEtag: attempt.partEtag };
    }
    // Without retained completion identity, a negative object read cannot prove
    // that an earlier provider write will not arrive later.
    if (!proof) {
      await tx.documentDeletionJob.update({
        where: { documentId },
        data: { state: "failed", nextRetryAt: new Date(now.getTime() + 3_600_000) },
      });
      return null;
    }
    if (
      attempt &&
      (attempt.slot.workspaceId !== workspaceId.toLowerCase() ||
        attempt.slot.deletedDocumentId !== documentId.toLowerCase() ||
        attempt.slot.state !== "deleted" ||
        attempt.slot.storedAttemptId !== attempt.id ||
        attempt.state !== "stored" ||
        !attempt.uploadId ||
        !attempt.partEtag ||
        attempt.id !== proof.writeId ||
        attempt.uploadId !== proof.uploadId ||
        attempt.partEtag !== proof.partEtag)
    ) {
      await tx.documentDeletionJob.update({
        where: { documentId },
        data: { state: "failed", nextRetryAt: new Date(now.getTime() + 3_600_000) },
      });
      return null;
    }
    const owner = randomUUID();
    const generation = job.leaseGeneration + 1;
    await tx.documentDeletionJob.update({
      where: { documentId },
      data: {
        leaseOwner: owner,
        leaseGeneration: generation,
        leaseExpiresAt: new Date(now.getTime() + LEASE_MS),
        nextRetryAt: null,
      },
    });
    return {
      workspaceId,
      documentId,
      owner,
      generation,
      key: job.objectKey,
      writeId: proof.writeId,
      completion: { uploadId: proof.uploadId, etag: proof.partEtag },
    };
  });
}

async function lockLease(database: Database, lease: Lease, action: "finish" | "defer" | "pending") {
  return uploadTransaction(database, async (tx) => {
    const rows = await tx.$queryRaw<
      { documentId: string }[]
    >`SELECT "documentId" FROM "DocumentDeletionJob" WHERE "documentId" = ${lease.documentId}::uuid AND "workspaceId" = ${lease.workspaceId}::uuid FOR UPDATE`;
    if (!rows.length) return false;
    const job = await tx.documentDeletionJob.findUnique({
      where: { documentId: lease.documentId },
      include: { document: true },
    });
    const clock = await tx.$queryRaw<{ now: Date }[]>`SELECT clock_timestamp() AS now`;
    const now = clock[0]?.now;
    if (!now) throw new Error("Database clock unavailable");
    if (
      !job ||
      job.state === "complete" ||
      job.leaseOwner !== lease.owner ||
      job.leaseGeneration !== lease.generation ||
      !job.leaseExpiresAt ||
      job.leaseExpiresAt <= now ||
      job.objectKey !== lease.key ||
      !job.document ||
      job.document.workspaceId !== lease.workspaceId.toLowerCase() ||
      job.document.objectKey !== lease.key ||
      !job.document.deletionRequestedAt
    )
      return false;
    if (action === "defer" || action === "pending") {
      const retryCount = Math.min(job.retryCount + 1, 1000);
      const delay = Math.min(60_000 * 2 ** Math.min(retryCount - 1, 6), 3_600_000);
      await tx.documentDeletionJob.update({
        where: { documentId: lease.documentId },
        data: {
          state: action === "pending" ? "pending" : "failed",
          retryCount,
          leaseOwner: null,
          leaseExpiresAt: null,
          nextRetryAt: new Date(now.getTime() + delay),
        },
      });
      return true;
    }
    await tx.documentDeletionJob.update({
      where: { documentId: lease.documentId },
      data: {
        state: "complete",
        documentRefId: null,
        objectKey: null,
        completedAt: now,
        leaseOwner: null,
        leaseExpiresAt: null,
        nextRetryAt: null,
      },
    });
    await tx.document.delete({ where: { id: lease.documentId } });
    return true;
  });
}

/** A negative read is final only after the retained multipart completion is closed. */
export async function cleanupDeletion(
  database: Database,
  storage: Pick<UploadStorage, "complete" | "remove" | "inspect">,
  lease: Lease,
) {
  try {
    if (lease.completion) {
      const outcome = await storage.complete(
        lease.key,
        lease.completion.uploadId,
        lease.completion.etag,
      );
      if (outcome !== "closed") {
        await lockLease(database, lease, "pending");
        return "pending" as const;
      }
    }
    const before = await storage.inspect(lease.key);
    if (before && before.writeId !== lease.writeId) {
      await lockLease(database, lease, "defer");
      return "pending" as const;
    }
    if (before) {
      try {
        await storage.remove(lease.key);
      } catch {
        /* Inspect can resolve an ambiguous delete. */
      }
    }
    if (await storage.inspect(lease.key)) {
      await lockLease(database, lease, "defer");
      return "pending" as const;
    }
    return (await lockLease(database, lease, "finish"))
      ? ("complete" as const)
      : ("lease_lost" as const);
  } catch {
    await lockLease(database, lease, "defer");
    return "pending" as const;
  }
}
