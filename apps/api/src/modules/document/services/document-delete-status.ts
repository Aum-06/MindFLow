import type { createDatabase } from "@mindflow/database";
import type { SessionClaims } from "../../auth/security/tokens.js";
import { permitsWorkspaceAction } from "../../workspace/policies/workspace-policy.js";
import { uploadTransaction } from "./upload-transaction.js";

class SessionExpired extends Error {}
export async function listDocumentDeletions(
  database: ReturnType<typeof createDatabase>,
  workspaceId: string,
  claims: SessionClaims,
) {
  try {
    return await uploadTransaction(database, async (tx) => {
      await tx.$executeRaw`SET LOCAL lock_timeout = '3s'`;
      const users = await tx.$queryRaw<
        { status: string }[]
      >`SELECT status::text AS status FROM "User" WHERE id = ${claims.userId}::uuid FOR UPDATE`;
      const sessions = await tx.$queryRaw<
        { revokedAt: Date | null; expiresAt: Date }[]
      >`SELECT "revokedAt", "expiresAt" FROM "Session" WHERE id = ${claims.sessionId}::uuid AND "userId" = ${claims.userId}::uuid FOR UPDATE`;
      const members = await tx.$queryRaw<
        { role: string }[]
      >`SELECT role::text AS role FROM "WorkspaceMembership" WHERE "workspaceId" = ${workspaceId}::uuid AND "userId" = ${claims.userId}::uuid FOR SHARE`;
      if (
        users[0]?.status !== "active" ||
        sessions[0]?.revokedAt !== null ||
        !permitsWorkspaceAction(members[0]?.role ?? "", "read")
      )
        return null;
      const jobs = await tx.documentDeletionJob.findMany({
        where: { workspaceId, state: { in: ["pending", "failed"] } },
        select: { documentId: true, state: true, document: { select: { displayName: true } } },
        orderBy: [{ createdAt: "desc" }, { documentId: "asc" }],
      });
      const now = (await tx.$queryRaw<{ now: Date }[]>`SELECT clock_timestamp() AS now`)[0]?.now;
      if (!now || sessions[0]!.expiresAt <= now) throw new SessionExpired();
      return jobs.map((job) => ({
        documentId: job.documentId,
        state: job.state,
        name: job.document?.displayName ?? "Document",
      }));
    });
  } catch (error) {
    if (error instanceof SessionExpired) return null;
    throw error;
  }
}
export async function documentDeletionStatus(
  database: ReturnType<typeof createDatabase>,
  workspaceId: string,
  documentId: string,
  claims: SessionClaims,
  retry: boolean,
) {
  try {
    return await uploadTransaction(database, async (tx) => {
      await tx.$executeRaw`SET LOCAL lock_timeout = '3s'`;
      const users = await tx.$queryRaw<
        { status: string }[]
      >`SELECT status::text AS status FROM "User" WHERE id = ${claims.userId}::uuid FOR UPDATE`;
      const sessions = await tx.$queryRaw<
        { revokedAt: Date | null; expiresAt: Date }[]
      >`SELECT "revokedAt", "expiresAt" FROM "Session" WHERE id = ${claims.sessionId}::uuid AND "userId" = ${claims.userId}::uuid FOR UPDATE`;
      const members = await tx.$queryRaw<
        { role: string }[]
      >`SELECT role::text AS role FROM "WorkspaceMembership" WHERE "workspaceId" = ${workspaceId}::uuid AND "userId" = ${claims.userId}::uuid FOR SHARE`;
      if (
        users[0]?.status !== "active" ||
        sessions[0]?.revokedAt !== null ||
        !permitsWorkspaceAction(members[0]?.role ?? "", retry ? "organizeDocument" : "read")
      )
        return null;
      const rows = await tx.$queryRaw<
        { state: "pending" | "failed" | "complete" }[]
      >`SELECT state::text AS state FROM "DocumentDeletionJob" WHERE "documentId" = ${documentId}::uuid AND "workspaceId" = ${workspaceId}::uuid FOR UPDATE`;
      if (!rows[0]) return null;
      if (retry && rows[0].state === "failed")
        await tx.documentDeletionJob.update({ where: { documentId }, data: { nextRetryAt: null } });
      const now = (await tx.$queryRaw<{ now: Date }[]>`SELECT clock_timestamp() AS now`)[0]?.now;
      if (!now || sessions[0]!.expiresAt <= now) throw new SessionExpired();
      return { state: rows[0].state };
    });
  } catch (error) {
    if (error instanceof SessionExpired) return null;
    throw error;
  }
}
