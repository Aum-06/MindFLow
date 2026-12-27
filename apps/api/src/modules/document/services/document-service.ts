import type { createDatabase } from "@mindflow/database";
import { authorizeWorkspace } from "../../workspace/repositories/workspace-access.js";
import { createDocumentRepository } from "../repositories/document-repository.js";
import type { SourceSigner } from "../storage/source-storage.js";

export function createDocumentService(
  database: ReturnType<typeof createDatabase>,
  signSource: SourceSigner,
) {
  const repository = createDocumentRepository(database);
  return {
    async list(workspaceId: string, userId: string) {
      if (!(await authorizeWorkspace(database, userId, workspaceId, "read"))) return null;
      const documents = await repository.list(workspaceId, userId);
      return documents.map((document) => ({ ...document, byteSize: document.byteSize.toString() }));
    },
    async source(workspaceId: string, documentId: string, userId: string) {
      if (!(await authorizeWorkspace(database, userId, workspaceId, "read"))) return null;
      const document = await repository.findSource(workspaceId, documentId, userId);
      if (!document) return null;
      try {
        return { url: await signSource(document.objectKey), expiresIn: 60 };
      } catch {
        return "unavailable" as const;
      }
    },
  };
}
