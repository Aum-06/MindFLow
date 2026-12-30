import type { createDatabase } from "@mindflow/database";
import type { DocumentListQuery } from "../validation/document-inputs.js";

export function createDocumentRepository(database: ReturnType<typeof createDatabase>) {
  return {
    list(workspaceId: string, userId: string, query: DocumentListQuery) {
      const sortField = {
        name: "displayName",
        uploaded: "createdAt",
        modified: "updatedAt",
        size: "byteSize",
      } as const;
      return database.document.findMany({
        where: {
          workspaceId,
          deletionRequestedAt: null,
          workspace: { memberships: { some: { userId } } },
          ...(query.search
            ? {
                displayName: {
                  contains: query.search.replace(/[\\%_]/g, "\\$&"),
                  mode: "insensitive" as const,
                },
              }
            : {}),
          ...(query.type ? { sourceType: query.type } : {}),
          ...(query.collection
            ? { collections: { some: { collectionId: query.collection } } }
            : {}),
          ...(query.tag ? { tags: { some: { tagId: query.tag } } } : {}),
        },
        select: {
          id: true,
          displayName: true,
          sourceType: true,
          byteSize: true,
          createdAt: true,
          updatedAt: true,
          collections: { select: { collection: { select: { id: true, name: true } } } },
          tags: { select: { tag: { select: { id: true, name: true } } } },
        },
        orderBy: [{ [sortField[query.sort]]: query.direction }, { id: query.direction }],
      });
    },
    findSource(workspaceId: string, documentId: string, userId: string) {
      return database.document.findFirst({
        where: {
          id: documentId,
          workspaceId,
          deletionRequestedAt: null,
          workspace: { memberships: { some: { userId } } },
        },
        select: { objectKey: true },
      });
    },
  };
}
