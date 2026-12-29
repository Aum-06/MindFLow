import { uploadTransaction } from "./upload-transaction.js";
import type { createDatabase } from "@mindflow/database";
import type { UploadStorage } from "../storage/upload-storage.js";
import {
  createUploadAttemptService,
  lockFencedAttempt,
  type UploadLease,
} from "./upload-attempt-service.js";
import { verifyCompletedUpload } from "./upload-verification.js";
import { finalizeUpload } from "./upload-finalize-service.js";

/** Replays only a durable, fenced completion intent; uncertain outcomes remain pending. */
export async function reconcileCompletion(
  database: ReturnType<typeof createDatabase>,
  storage: UploadStorage,
  lease: UploadLease,
) {
  const intent = await createUploadAttemptService(database).loadCompletionIntent(lease);
  if (!intent) return { kind: "lease_lost" } as const;
  const result = await verifyCompletedUpload(storage, intent.expected);
  if (result.kind === "missing") {
    return uploadTransaction(database, async (tx) => {
      const attempt = await lockFencedAttempt(tx, lease, ["uploading", "reconciling"]);
      if (
        !attempt ||
        !["completing", "reconciling"].includes(attempt.state) ||
        !attempt.completionRequested
      )
        return { kind: "lease_lost" } as const;
      await tx.documentUploadAttempt.update({
        where: { id: attempt.id },
        data: { state: "cleanup" },
      });
      await tx.documentUploadSlot.update({
        where: { id: lease.slotId },
        data: { state: "reconciling" },
      });
      return { kind: "cleanup" } as const;
    });
  }
  if (result.kind !== "verified") return result;
  return finalizeUpload(database, intent.workspaceId, intent.claims, lease, result.value);
}
