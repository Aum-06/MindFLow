import type { createDatabase } from "@mindflow/database";
import { authorizeWorkspace } from "../../workspace/repositories/workspace-access.js";
import { createDocumentRepository } from "../repositories/document-repository.js";
import type { SourceSigner } from "../storage/source-storage.js";
import type { DocumentListQuery } from "../validation/document-inputs.js";
import { uploadTransaction } from "./upload-transaction.js";
import type { SessionClaims } from "../../auth/security/tokens.js";
import { permitsWorkspaceAction } from "../../workspace/policies/workspace-policy.js";

export function createDocumentService(
  database: ReturnType<typeof createDatabase>,
  signSource: SourceSigner,
) {
  const repository = createDocumentRepository(database);
  return {
    async list(workspaceId: string, userId: string, query: DocumentListQuery) {
      if (!(await authorizeWorkspace(database, userId, workspaceId, "read"))) return null;
      const documents = await repository.list(workspaceId, userId, query);
      return documents.map((document) => ({
        ...document,
        byteSize: document.byteSize.toString(),
        collections: document.collections.map((item) => item.collection),
        tags: document.tags.map((item) => item.tag),
      }));
    },
    async source(
      workspaceId: string,
      documentId: string,
      claims: SessionClaims,
      deliver: (value: { url: string; expiresIn: number }) => void,
    ) {
      const deadline = performance.now() + 8_000;
      return uploadTransaction(database, async (tx) => {
        await tx.$executeRaw`SET LOCAL lock_timeout = '3s'`;
        const users = await tx.$queryRaw<
          { status: string }[]
        >`SELECT status::text AS status FROM "User" WHERE id = ${claims.userId}::uuid FOR SHARE`;
        const sessions = await tx.$queryRaw<
          { expiresAt: Date; revokedAt: Date | null }[]
        >`SELECT "expiresAt", "revokedAt" FROM "Session" WHERE id = ${claims.sessionId}::uuid AND "userId" = ${claims.userId}::uuid FOR SHARE`;
        const members = await tx.$queryRaw<
          { role: string }[]
        >`SELECT role::text AS role FROM "WorkspaceMembership" WHERE "workspaceId" = ${workspaceId}::uuid AND "userId" = ${claims.userId}::uuid FOR SHARE`;
        if (
          users[0]?.status !== "active" ||
          sessions[0]?.revokedAt !== null ||
          !permitsWorkspaceAction(members[0]?.role ?? "", "read")
        )
          return null;
        const documents = await tx.$queryRaw<
          { objectKey: string }[]
        >`SELECT d."objectKey" FROM "Document" d WHERE d.id = ${documentId}::uuid AND d."workspaceId" = ${workspaceId}::uuid AND d."deletionRequestedAt" IS NULL FOR SHARE OF d`;
        if (!documents[0]) return null;
        const remaining = deadline - performance.now();
        if (remaining <= 0) return "unavailable" as const;
        let timer: ReturnType<typeof setTimeout> | undefined;
        try {
          const timeout = new Promise<never>((_, reject) => {
            timer = setTimeout(() => reject(new Error("Signing timed out")), remaining);
          });
          const url = await Promise.race([signSource(documents[0].objectKey), timeout]);
          const clock = (await tx.$queryRaw<{ now: Date }[]>`SELECT clock_timestamp() AS now`)[0]
            ?.now;
          if (!clock || sessions[0]!.expiresAt <= clock || performance.now() >= deadline)
            return "unavailable" as const;
          // Queue the response while holding the document and authorization locks.
          deliver({ url, expiresIn: 60 });
          return "sent" as const;
        } catch {
          return "unavailable" as const;
        } finally {
          if (timer) clearTimeout(timer);
        }
      });
    },
  };
}
