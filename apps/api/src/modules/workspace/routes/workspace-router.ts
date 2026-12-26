import { Router, type ErrorRequestHandler } from "express";
import type { AuthOptions } from "../../auth/auth-options.js";
import { requireWorkspaceSession } from "../middleware/workspace-session.js";
import { createWorkspaceController } from "../controllers/workspace-controller.js";

export function createWorkspaceRouter(options: AuthOptions): Router {
  const router = Router();
  router.use((_req, res, next) => {
    res.setHeader("Cache-Control", "no-store");
    next();
  });
  router.use(requireWorkspaceSession(options));
  const controller = createWorkspaceController(options.database);
  router.post("/", controller.createWorkspace(false));
  router.post("/first", controller.createWorkspace(true));
  router.get("/", controller.list);
  router.get("/:id", controller.detail);
  router.patch("/:id", controller.updateSettings);
  // Database errors may contain submitted workspace text; never pass them to the shared logger.
  const sanitizeError: ErrorRequestHandler = (_error, _req, _res, next) => {
    next(new Error("Workspace operation failed"));
  };
  router.use(sanitizeError);
  return router;
}
