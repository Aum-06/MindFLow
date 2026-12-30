import { uploadTransaction } from "./upload-transaction.js";
import { randomUUID } from "node:crypto";
import type { createDatabase } from "@mindflow/database";
import type { SessionClaims } from "../../auth/security/tokens.js";
import { permitsWorkspaceAction } from "../../workspace/policies/workspace-policy.js";
import { lockFencedAttempt, type UploadLease } from "./upload-attempt-service.js";
import { isVerifiedUpload, type VerifiedUpload } from "./upload-verification.js";

function sourceType(name: string): "PDF" | "DOCX" | "TXT" | "Markdown" | null {
  if (!name.includes(".")) return null;
  const extension = name.slice(name.lastIndexOf(".") + 1).toLowerCase();
  if (extension === "pdf") return "PDF";
  if (extension === "docx") return "DOCX";
  if (extension === "txt") return "TXT";
  if (extension === "md" || extension === "markdown") return "Markdown";
  return null;
}

/** Call only after the provider outcome is terminal and its bytes have been verified. */
export async function finalizeUpload(
  database: ReturnType<typeof createDatabase>,
  workspaceId: string,
  claims: SessionClaims,
  lease: UploadLease,
  verified: VerifiedUpload,
) {
  if (!isVerifiedUpload(verified)) return { kind: "unverified" } as const;
  return uploadTransaction(database, async (tx) => {
    await tx.$executeRaw`SET LOCAL lock_timeout = '3s'`;
    // These locks serialize the final authorization check with session revocation.
    const users = await tx.$queryRaw<{ status: string }[]>`
      SELECT status::text AS status FROM "User" WHERE id = ${claims.userId}::uuid FOR UPDATE`;
    const sessions = await tx.$queryRaw<{ revokedAt: Date | null; expiresAt: Date }[]>`
      SELECT "revokedAt", "expiresAt" FROM "Session"
      WHERE id = ${claims.sessionId}::uuid AND "userId" = ${claims.userId}::uuid FOR UPDATE`;
    const memberships = await tx.$queryRaw<{ role: string }[]>`
      SELECT role::text AS role FROM "WorkspaceMembership"
      WHERE "workspaceId" = ${workspaceId}::uuid AND "userId" = ${claims.userId}::uuid FOR SHARE`;
    const attempt = await lockFencedAttempt(tx, lease, ["uploading", "reconciling"]);
    if (!attempt || !["completing", "reconciling"].includes(attempt.state))
      return { kind: "lease_lost" } as const;
    const type = sourceType(attempt.slot.displayName);
    if (
      !type ||
      !attempt.completionRequested ||
      !attempt.uploadId ||
      !attempt.partEtag ||
      !attempt.fingerprint ||
      !attempt.byteSize ||
      attempt.slot.workspaceId !== workspaceId.toLowerCase() ||
      attempt.uploaderId !== claims.userId.toLowerCase() ||
      attempt.sessionId !== claims.sessionId.toLowerCase() ||
      attempt.id !== verified.writeId ||
      attempt.objectKey !== verified.objectKey ||
      attempt.uploadId !== verified.uploadId ||
      attempt.partEtag !== verified.partEtag ||
      attempt.fingerprint !== verified.fingerprint ||
      attempt.slot.contentHash !== verified.fingerprint ||
      !Number.isSafeInteger(verified.size) ||
      Number(attempt.byteSize) !== verified.size
    )
      return { kind: "unverified" } as const;
    // A session can expire naturally while waiting for a batch/slot lock.
    const clock = await tx.$queryRaw<{ now: Date }[]>`SELECT clock_timestamp() AS now`;
    const now = clock[0]?.now;
    if (!now) throw new Error("Database clock unavailable");
    const authorized =
      users[0]?.status === "active" &&
      sessions[0]?.revokedAt === null &&
      sessions[0].expiresAt > now &&
      permitsWorkspaceAction(memberships[0]?.role ?? "", "uploadDocument");
    if (!authorized) {
      await tx.documentUploadAttempt.update({
        where: { id: attempt.id },
        data: { state: "cleanup", nextRetryAt: null },
      });
      await tx.documentUploadSlot.update({
        where: { id: lease.slotId },
        data: { state: "reconciling" },
      });
      return { kind: "cleanup" } as const;
    }
    const documentId = randomUUID();
    await tx.document.create({
      data: {
        id: documentId,
        workspaceId: attempt.slot.workspaceId,
        uploaderId: attempt.uploaderId,
        displayName: attempt.slot.displayName,
        sourceType: type,
        byteSize: attempt.byteSize,
        objectKey: attempt.objectKey,
      },
    });
    await tx.$executeRaw`INSERT INTO "DocumentSourceProof" ("documentId", "workspaceId", "writeId", "uploadId", "partEtag") VALUES (${documentId}::uuid, ${attempt.slot.workspaceId}::uuid, ${attempt.id}::uuid, ${attempt.uploadId}, ${attempt.partEtag})`;
    await tx.documentUploadAttempt.update({ where: { id: attempt.id }, data: { state: "stored" } });
    await tx.documentUploadSlot.update({
      where: { id: lease.slotId },
      data: {
        state: "stored",
        documentId,
        storedObjectKey: attempt.objectKey,
        storedAttemptId: attempt.id,
        storedAttemptState: "stored",
      },
    });
    return { kind: "stored", documentId } as const;
  });
}
