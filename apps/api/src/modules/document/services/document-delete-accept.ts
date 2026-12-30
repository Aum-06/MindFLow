import type { createDatabase } from "@mindflow/database";
import type { SessionClaims } from "../../auth/security/tokens.js";
import { permitsWorkspaceAction } from "../../workspace/policies/workspace-policy.js";
import { uploadLockName } from "./upload-lock.js";
import { uploadTransaction } from "./upload-transaction.js";
class SessionExpired extends Error {}

/** Atomically fences normal document access and retains its upload replay identity. */
export async function acceptDocumentDeletion(
  database: ReturnType<typeof createDatabase>,
  workspaceId: string,
  documentId: string,
  claims: SessionClaims,
) {
  const link = await database.documentUploadSlot.findFirst({
    where: { documentId, workspaceId },
    select: { id: true, batch: { select: { id: true, uploaderId: true, idempotencyKey: true } } },
  });
  try {
    return await uploadTransaction(database, async (tx) => {
      await tx.$executeRaw`SET LOCAL lock_timeout = '3s'`;
      if (link) {
        const lockName = uploadLockName(
          workspaceId,
          link.batch.uploaderId,
          link.batch.idempotencyKey,
        );
        await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtextextended(${lockName}, 0))::text`;
      }
      const users = await tx.$queryRaw<
        { status: string }[]
      >`SELECT status::text AS status FROM "User" WHERE id = ${claims.userId}::uuid FOR UPDATE`;
      const sessions = await tx.$queryRaw<
        { expiresAt: Date; revokedAt: Date | null }[]
      >`SELECT "expiresAt", "revokedAt" FROM "Session" WHERE id = ${claims.sessionId}::uuid AND "userId" = ${claims.userId}::uuid FOR UPDATE`;
      const memberships = await tx.$queryRaw<
        { role: string }[]
      >`SELECT role::text AS role FROM "WorkspaceMembership" WHERE "workspaceId" = ${workspaceId}::uuid AND "userId" = ${claims.userId}::uuid FOR SHARE`;
      if (
        users[0]?.status !== "active" ||
        sessions[0]?.revokedAt !== null ||
        !permitsWorkspaceAction(memberships[0]?.role ?? "", "organizeDocument")
      )
        return null;
      if (link) {
        await tx.$queryRaw`SELECT id FROM "DocumentUploadBatch" WHERE id = ${link.batch.id}::uuid AND "workspaceId" = ${workspaceId}::uuid FOR UPDATE`;
        await tx.$queryRaw`SELECT id FROM "DocumentUploadSlot" WHERE id = ${link.id}::uuid AND "batchId" = ${link.batch.id}::uuid FOR UPDATE`;
        await tx.$queryRaw`SELECT id FROM "DocumentUploadAttempt" WHERE "slotId" = ${link.id}::uuid ORDER BY id FOR UPDATE`;
      }
      const initialClock = await tx.$queryRaw<{ now: Date }[]>`SELECT clock_timestamp() AS now`;
      if (!initialClock[0] || sessions[0]!.expiresAt <= initialClock[0].now) return null;
      const existing = await tx.documentDeletionJob.findFirst({
        where: { documentId, workspaceId },
        select: { state: true },
      });
      if (existing) return existing;
      const documents = await tx.$queryRaw<
        { id: string; objectKey: string }[]
      >`SELECT id, "objectKey" FROM "Document" WHERE id = ${documentId}::uuid AND "workspaceId" = ${workspaceId}::uuid AND "deletionRequestedAt" IS NULL FOR UPDATE`;
      const document = documents[0];
      if (!document) {
        const now = (await tx.$queryRaw<{ now: Date }[]>`SELECT clock_timestamp() AS now`)[0]?.now;
        if (!now || sessions[0]!.expiresAt <= now) return null;
        return tx.documentDeletionJob.findFirst({
          where: { documentId, workspaceId },
          select: { state: true },
        });
      }
      const slot = await tx.documentUploadSlot.findFirst({
        where: { documentId, workspaceId },
        select: { id: true, state: true, storedObjectKey: true },
      });
      // A slot discovered after the preliminary lookup must be retried with its parent locks.
      if (slot && (!link || slot.id !== link.id)) throw new Error("Upload link changed");
      if (slot && (slot.state !== "stored" || slot.storedObjectKey !== document.objectKey))
        throw new Error("Upload link is not settled");
      const clock = await tx.$queryRaw<{ now: Date }[]>`SELECT clock_timestamp() AS now`;
      if (!clock[0] || sessions[0]!.expiresAt <= clock[0].now) return null;
      await tx.document.update({
        where: { id: documentId },
        data: { deletionRequestedAt: clock[0].now },
      });
      await tx.documentDeletionJob.create({
        data: { documentId, documentRefId: documentId, workspaceId, objectKey: document.objectKey },
      });
      if (slot)
        await tx.documentUploadSlot.update({
          where: { id: slot.id },
          data: { state: "deleted", documentId: null, deletedDocumentId: documentId },
        });
      const after = (await tx.$queryRaw<{ now: Date }[]>`SELECT clock_timestamp() AS now`)[0]?.now;
      if (!after || sessions[0]!.expiresAt <= after) throw new SessionExpired();
      return { state: "pending" as const };
    });
  } catch (error) {
    if (error instanceof SessionExpired) return null;
    throw error;
  }
}
