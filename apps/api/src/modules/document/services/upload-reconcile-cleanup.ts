import { uploadTransaction } from "./upload-transaction.js";
import type { createDatabase } from "@mindflow/database";
import type { UploadStorage } from "../storage/upload-storage.js";
import { lockFencedAttempt, type UploadLease } from "./upload-attempt-service.js";

/** Settle a denied completion without deleting a published or foreign object. */
export async function reconcileUploadCleanup(
  database: ReturnType<typeof createDatabase>,
  storage: Pick<UploadStorage, "complete" | "inspect" | "remove">,
  lease: UploadLease,
) {
  const intent = await uploadTransaction(database, async (tx) => {
    const attempt = await lockFencedAttempt(tx, lease, ["reconciling"]);
    if (
      !attempt ||
      attempt.state !== "cleanup" ||
      !attempt.completionRequested ||
      !attempt.uploadId ||
      !attempt.partEtag ||
      attempt.slot.documentId ||
      (await tx.document.findUnique({
        where: { objectKey: attempt.objectKey },
        select: { id: true },
      }))
    )
      return null;
    return {
      id: attempt.id,
      key: attempt.objectKey,
      uploadId: attempt.uploadId,
      etag: attempt.partEtag,
    };
  });
  if (!intent) return { kind: "lease_lost" } as const;

  // Never infer safety from absence until completion for this ID is terminal.
  const outcome = await storage.complete(intent.key, intent.uploadId, intent.etag);
  if (outcome === "conflict" || outcome === "committed") return { kind: "pending" } as const;
  if (outcome !== "closed") throw new Error("Unexpected completion outcome");
  const object = await storage.inspect(intent.key);
  if (object && object.writeId !== intent.id) return { kind: "foreign" } as const;
  if (object) {
    await storage.remove(intent.key);
    if (await storage.inspect(intent.key)) return { kind: "pending" } as const;
  }

  return uploadTransaction(database, async (tx) => {
    const attempt = await lockFencedAttempt(tx, lease, ["reconciling"]);
    if (
      !attempt ||
      attempt.state !== "cleanup" ||
      !attempt.completionRequested ||
      attempt.objectKey !== intent.key ||
      attempt.uploadId !== intent.uploadId ||
      attempt.partEtag !== intent.etag ||
      attempt.slot.documentId ||
      (await tx.document.findUnique({ where: { objectKey: intent.key }, select: { id: true } }))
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
