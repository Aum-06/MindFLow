import type { RequestHandler } from "express";
import type { createDatabase } from "@mindflow/database";
import type { SessionClaims } from "../../auth/security/tokens.js";
import { createDocumentService } from "../services/document-service.js";
import type { SourceSigner } from "../storage/source-storage.js";
import { documentIdentifier, documentListQuery } from "../validation/document-inputs.js";

const denied = { error: { code: "NOT_FOUND", message: "Resource not found" } };
const unavailable = {
  error: {
    code: "STORAGE_UNAVAILABLE",
    message: "Source access is temporarily unavailable. Try again.",
  },
};
export function createDocumentController(
  database: ReturnType<typeof createDatabase>,
  signSource: SourceSigner,
) {
  const service = createDocumentService(database, signSource);
  const list: RequestHandler = async (req, res) => {
    const workspaceId = documentIdentifier.safeParse(
      (req.params as Record<string, string>).workspaceId,
    );
    const claims = res.locals.workspaceClaims as SessionClaims;
    const query = documentListQuery.safeParse(req.query);
    if (!query.success) {
      res
        .status(400)
        .json({ error: { code: "INVALID_QUERY", message: "Invalid document filters" } });
      return;
    }
    const result = workspaceId.success
      ? await service.list(workspaceId.data, claims.userId, query.data)
      : null;
    if (!result) {
      res.status(404).json(denied);
      return;
    }
    res.json(result);
  };
  const source: RequestHandler = async (req, res) => {
    const workspaceId = documentIdentifier.safeParse(
      (req.params as Record<string, string>).workspaceId,
    );
    const documentId = documentIdentifier.safeParse(req.params.documentId);
    const claims = res.locals.workspaceClaims as SessionClaims;
    const result =
      workspaceId.success && documentId.success
        ? await service.source(workspaceId.data, documentId.data, claims, (value) =>
            res.json(value),
          )
        : null;
    if (!result) {
      res.status(404).json(denied);
      return;
    }
    if (result === "unavailable") {
      res.status(503).json(unavailable);
      return;
    }
  };
  return { list, source };
}
