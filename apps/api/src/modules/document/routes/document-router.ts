import { Router, type ErrorRequestHandler } from "express";
import rateLimit from "express-rate-limit";
import type { AuthOptions } from "../../auth/auth-options.js";
import { requireWorkspaceSession } from "../../workspace/middleware/workspace-session.js";
import { createDocumentController } from "../controllers/document-controller.js";
import { createDocumentOrganizationController } from "../controllers/document-organization-controller.js";
import { createUploadBatchController } from "../controllers/upload-batch-controller.js";
import { createDocumentDeletionController } from "../controllers/document-deletion-controller.js";
import type { SourceSigner } from "../storage/source-storage.js";

export function createDocumentRouter(
  options: AuthOptions,
  signSource: SourceSigner,
  requestRecovery?: (workspaceId: string, batchId: string) => void,
  requestDeletionRecovery?: () => void,
): Router {
  const router = Router({ mergeParams: true });
  router.use((_req, res, next) => {
    res.setHeader("Cache-Control", "no-store");
    next();
  });
  router.use(requireWorkspaceSession(options));
  const controller = createDocumentController(options.database, signSource);
  const organization = createDocumentOrganizationController(options.database);
  const upload = createUploadBatchController(options.database, requestRecovery);
  const deletion = createDocumentDeletionController(options.database, requestDeletionRecovery);
  const batchLimit = rateLimit({
    windowMs: 60_000,
    limit: 60,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    keyGenerator: (req, res) =>
      `${String(res.locals.workspaceClaims.userId)}:${String((req.params as Record<string, string>).workspaceId).toLowerCase()}`,
    message: {
      error: { code: "RATE_LIMITED", message: "Too many upload batches. Try again shortly." },
    },
  });
  router.post("/uploads", batchLimit, upload.create);
  router.get("/uploads/:batchId", upload.status);
  router.get("/organization", organization.list);
  router.post("/collections", organization.createCollection);
  router.patch("/collections/:collectionId", organization.renameCollection);
  router.post("/tags", organization.createTag);
  router.get("/deletions", deletion.list);
  router.post("/:documentId/deletion", deletion.accept);
  router.get("/:documentId/deletion", deletion.status);
  router.post("/:documentId/deletion/retry", deletion.retry);
  router.get("/", controller.list);
  router.patch("/:documentId", organization.editDocument);
  router.get("/:documentId/source", controller.source);
  const sanitize: ErrorRequestHandler = (_error, _req, _res, next) =>
    next(new Error("Document operation failed"));
  router.use(sanitize);
  return router;
}
