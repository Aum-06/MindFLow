import { Router, type ErrorRequestHandler } from "express";
import type { AuthOptions } from "../../auth/auth-options.js";
import { requireWorkspaceSession } from "../../workspace/middleware/workspace-session.js";
import { createDocumentController } from "../controllers/document-controller.js";
import type { SourceSigner } from "../storage/source-storage.js";

export function createDocumentRouter(options: AuthOptions, signSource: SourceSigner): Router {
  const router = Router({ mergeParams: true });
  router.use((_req, res, next) => {
    res.setHeader("Cache-Control", "no-store");
    next();
  });
  router.use(requireWorkspaceSession(options));
  const controller = createDocumentController(options.database, signSource);
  router.get("/", controller.list);
  router.get("/:documentId/source", controller.source);
  const sanitize: ErrorRequestHandler = (_error, _req, _res, next) =>
    next(new Error("Document operation failed"));
  router.use(sanitize);
  return router;
}
