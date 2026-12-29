import { uploadTransaction } from "./upload-transaction.js";
import type { createDatabase } from "@mindflow/database";
import type { UploadStorage } from "../storage/upload-storage.js";
import { lockFencedAttempt, type UploadLease } from "./upload-attempt-service.js";

/** Close an expired attempt only when it never recorded a completion intent. */
export async function reconcileIncompleteUpload(
  database: ReturnType<typeof createDatabase>,
  storage: Pick<UploadStorage, "abort" | "isClosed">,
  lease: UploadLease,
) {
  const intent = await uploadTransaction(database, async (tx) => {
    const attempt = await lockFencedAttempt(tx, lease, ["reconciling"]);
    if (!attempt || !["reconciling", "cleanup"].includes(attempt.state)) return null;
    if (attempt.completionRequested) return null;
    if (attempt.state !== "cleanup") {
      await tx.documentUploadAttempt.update({
        where: { id: attempt.id },
        data: { state: "cleanup" },
      });
    }
    return { objectKey: attempt.objectKey, uploadId: attempt.uploadId };
  });
  if (!intent) return { kind: "lease_lost" } as const;

  // Unknown initiation IDs cannot have been completed: completion requires a
  // recorded ID and intent. The bucket lifecycle removes such orphaned parts.
  if (intent.uploadId) {
    if (!(await storage.isClosed(intent.objectKey, intent.uploadId))) {
      await storage.abort(intent.objectKey, intent.uploadId);
      if (!(await storage.isClosed(intent.objectKey, intent.uploadId)))
        return { kind: "pending" } as const;
    }
  }

  return uploadTransaction(database, async (tx) => {
    const attempt = await lockFencedAttempt(tx, lease, ["reconciling"]);
    if (
      !attempt ||
      attempt.state !== "cleanup" ||
      attempt.completionRequested ||
      attempt.objectKey !== intent.objectKey ||
      attempt.uploadId !== intent.uploadId
    )
      return { kind: "lease_lost" } as const;
    await tx.documentUploadAttempt.update({
      where: { id: attempt.id },
      data: { state: "cleaned" },
    });
    await tx.documentUploadSlot.update({
      where: { id: lease.slotId },
      data: { state: "retryable", rejectionCode: null },
    });
    return { kind: "retryable" } as const;
  });
}
