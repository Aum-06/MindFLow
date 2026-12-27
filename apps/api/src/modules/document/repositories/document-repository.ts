import type { createDatabase } from "@mindflow/database";

export function createDocumentRepository(database: ReturnType<typeof createDatabase>) {
  return {
    list(workspaceId: string, userId: string) {
      return database.document.findMany({
        where: { workspaceId, workspace: { memberships: { some: { userId } } } },
        select: {
          id: true,
          displayName: true,
          sourceType: true,
          byteSize: true,
          createdAt: true,
          updatedAt: true,
        },
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      });
    },
    findSource(workspaceId: string, documentId: string, userId: string) {
      return database.document.findFirst({
        where: { id: documentId, workspaceId, workspace: { memberships: { some: { userId } } } },
        select: { objectKey: true },
      });
    },
  };
}
