import type { createDatabase } from "@mindflow/database";
import { permitsWorkspaceAction } from "../../workspace/policies/workspace-policy.js";
import { uploadTransaction } from "./upload-transaction.js";
import type { z } from "zod";
import type { documentEditInput } from "../validation/document-inputs.js";
import type { SessionClaims } from "../../auth/security/tokens.js";

type Database = ReturnType<typeof createDatabase>;
type Edit = z.infer<typeof documentEditInput>;
class AuthorizationExpired extends Error {}

export function createDocumentOrganizationService(database: Database) {
  async function transaction<T>(
    workspaceId: string,
    claims: SessionClaims,
    action: string,
    work: (tx: Parameters<Parameters<Database["$transaction"]>[0]>[0]) => Promise<T>,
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
        const members = await tx.$queryRaw<{ role: string }[]>`
        SELECT role::text AS role FROM "WorkspaceMembership"
        WHERE "workspaceId" = ${workspaceId}::uuid AND "userId" = ${claims.userId}::uuid FOR SHARE`;
        const clock = await tx.$queryRaw<{ now: Date }[]>`SELECT clock_timestamp() AS now`;
        if (
          users[0]?.status !== "active" ||
          sessions[0]?.revokedAt !== null ||
          !clock[0] ||
          sessions[0].expiresAt <= clock[0].now ||
          !permitsWorkspaceAction(members[0]?.role ?? "", action)
        )
          return null;
        const result = await work(tx);
        const after = await tx.$queryRaw<{ now: Date }[]>`SELECT clock_timestamp() AS now`;
        if (!after[0] || sessions[0].expiresAt <= after[0].now) throw new AuthorizationExpired();
        return result;
      });
    } catch (error) {
      if (error instanceof AuthorizationExpired) return null;
      throw error;
    }
  }
  return {
    list(workspaceId: string, claims: SessionClaims) {
      return transaction(workspaceId, claims, "read", async (tx) => {
        const [collections, tags] = await Promise.all([
          tx.documentCollection.findMany({
            where: { workspaceId },
            select: { id: true, name: true },
            orderBy: [{ name: "asc" }, { id: "asc" }],
          }),
          tx.documentTag.findMany({
            where: { workspaceId },
            select: { id: true, name: true },
            orderBy: [{ name: "asc" }, { id: "asc" }],
          }),
        ]);
        return { collections, tags };
      });
    },
    create(workspaceId: string, claims: SessionClaims, kind: "collection" | "tag", name: string) {
      return transaction(workspaceId, claims, "organizeDocument", async (tx) => {
        const data = { workspaceId, name };
        const select = { id: true, name: true } as const;
        return kind === "collection"
          ? tx.documentCollection.create({ data, select })
          : tx.documentTag.create({ data, select });
      });
    },
    renameCollection(workspaceId: string, claims: SessionClaims, id: string, name: string) {
      return transaction(workspaceId, claims, "organizeDocument", async (tx) => {
        const result = await tx.documentCollection.updateMany({
          where: { id, workspaceId },
          data: { name },
        });
        return result.count ? { id, name } : null;
      });
    },
    editDocument(workspaceId: string, claims: SessionClaims, id: string, edit: Edit) {
      return transaction(workspaceId, claims, "organizeDocument", async (tx) => {
        const documents = await tx.$queryRaw<
          { id: string; updatedAt: Date }[]
        >`SELECT id, "updatedAt" FROM "Document" WHERE id = ${id}::uuid AND "workspaceId" = ${workspaceId}::uuid AND "deletionRequestedAt" IS NULL FOR UPDATE`;
        if (!documents.length) return null;
        if (documents[0]!.updatedAt.getTime() !== new Date(edit.expectedUpdatedAt).getTime())
          return "conflict" as const;
        if (
          edit.collections &&
          (await tx.documentCollection.count({
            where: { workspaceId, id: { in: edit.collections } },
          })) !== edit.collections.length
        )
          return null;
        if (
          edit.tags &&
          (await tx.documentTag.count({ where: { workspaceId, id: { in: edit.tags } } })) !==
            edit.tags.length
        )
          return null;
        if (edit.collections) {
          await tx.documentCollectionMembership.deleteMany({
            where: { workspaceId, documentId: id },
          });
          await tx.documentCollectionMembership.createMany({
            data: edit.collections.map((collectionId) => ({
              workspaceId,
              documentId: id,
              collectionId,
            })),
          });
        }
        if (edit.tags) {
          await tx.documentTagMembership.deleteMany({ where: { workspaceId, documentId: id } });
          await tx.documentTagMembership.createMany({
            data: edit.tags.map((tagId) => ({ workspaceId, documentId: id, tagId })),
          });
        }
        await tx.$executeRaw`UPDATE "Document" SET "displayName" = COALESCE(${edit.name ?? null}, "displayName"), "updatedAt" = GREATEST(clock_timestamp(), ${documents[0]!.updatedAt}::timestamptz + interval '1 millisecond') WHERE id = ${id}::uuid AND "workspaceId" = ${workspaceId}::uuid`;
        return { id };
      });
    },
  };
}
