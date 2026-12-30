import type { RequestHandler } from "express";
import type { createDatabase } from "@mindflow/database";
import type { SessionClaims } from "../../auth/security/tokens.js";
import { acceptDocumentDeletion } from "../services/document-delete-accept.js";
import {
  documentDeletionStatus,
  listDocumentDeletions,
} from "../services/document-delete-status.js";
import { documentIdentifier } from "../validation/document-inputs.js";

export function createDocumentDeletionController(
  database: ReturnType<typeof createDatabase>,
  requestRecovery: () => void = () => {},
) {
  const handler =
    (action: "accept" | "status" | "retry"): RequestHandler =>
    async (req, res) => {
      const workspace = documentIdentifier.safeParse(
        (req.params as Record<string, string>).workspaceId,
      );
      const document = documentIdentifier.safeParse(req.params.documentId);
      const claims = res.locals.workspaceClaims as SessionClaims;
      const result =
        workspace.success && document.success
          ? action === "accept"
            ? await acceptDocumentDeletion(database, workspace.data, document.data, claims)
            : await documentDeletionStatus(
                database,
                workspace.data,
                document.data,
                claims,
                action === "retry",
              )
          : null;
      if (!result) {
        res.status(404).json({ error: { code: "NOT_FOUND", message: "Resource not found" } });
        return;
      }
      if (result.state !== "complete") requestRecovery();
      res.status(result.state === "complete" || action === "status" ? 200 : 202).json(result);
    };
  const list: RequestHandler = async (req, res) => {
    const workspace = documentIdentifier.safeParse(
      (req.params as Record<string, string>).workspaceId,
    );
    const result = workspace.success
      ? await listDocumentDeletions(
          database,
          workspace.data,
          res.locals.workspaceClaims as SessionClaims,
        )
      : null;
    if (!result) {
      res.status(404).json({ error: { code: "NOT_FOUND", message: "Resource not found" } });
      return;
    }
    if (result.length) requestRecovery();
    res.json(result);
  };
  return { list, accept: handler("accept"), status: handler("status"), retry: handler("retry") };
}
