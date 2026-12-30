import express, { type Express, type RequestHandler } from "express";
import helmet from "helmet";
import cors from "cors";
import type { Logger } from "@mindflow/observability";
import { buildCorsOptions } from "../http/cors.js";
import { requestContext } from "../http/middleware/request-context.js";
import { requestLogger } from "../http/middleware/request-logger.js";
import { defaultRateLimiter } from "../http/middleware/rate-limit.js";
import { createErrorHandler } from "../http/middleware/error-handler.js";
import { createHealthRouter } from "../http/health-router.js";
import { createAuthRouter } from "../modules/auth/routes/auth-router.js";
import type { AuthOptions } from "../modules/auth/auth-options.js";
import { createWorkspaceRouter } from "../modules/workspace/routes/workspace-router.js";
import { createDocumentRouter } from "../modules/document/routes/document-router.js";
import type { SourceSigner } from "../modules/document/storage/source-storage.js";
import type { UploadStorage } from "../modules/document/storage/upload-storage.js";
import { createUploadTransferController } from "../modules/document/controllers/upload-transfer-controller.js";
import { requireWorkspaceSession } from "../modules/workspace/middleware/workspace-session.js";

export interface CreateAppOptions {
  logger: Logger;
  corsOrigins: string[];
  checkDatabase: () => Promise<void>;
  auth?: AuthOptions;
  signSource?: SourceSigner;
  uploadStorage?: UploadStorage;
  requestUploadRecovery?: (workspaceId: string, batchId: string) => void;
  requestDeletionRecovery?: () => void;
}

// An unauthenticated peer must not hold a raw request open indefinitely.
const boundUploadRequest: RequestHandler = (req, res, next) => {
  res.setHeader("Connection", "close");
  const timer = setTimeout(() => {
    if (!res.headersSent) res.status(408).end();
    else res.destroy();
  }, 60_000);
  timer.unref();
  const clear = () => clearTimeout(timer);
  req.once("end", clear);
  res.once("close", clear);
  next();
};

/**
 * Builds the Express application. Dependencies are injected so tests can supply a silent logger
 * and a controlled set of origins.
 */
export function createApp(options: CreateAppOptions): Express {
  const { logger, corsOrigins } = options;
  const app = express();

  app.disable("x-powered-by");
  app.use("/api/workspaces/:workspaceId/documents/uploads", boundUploadRequest);
  app.use(helmet());
  app.use(cors(buildCorsOptions(corsOrigins)));
  app.use(requestContext);
  app.use(requestLogger(logger));

  app.use(createHealthRouter(options.checkDatabase));
  app.use(defaultRateLimiter);
  if (options.auth) {
    app.post(
      "/api/workspaces/:workspaceId/documents/uploads/:batchId/files/:slotId",
      requireWorkspaceSession(options.auth),
      createUploadTransferController(options.auth.database, options.uploadStorage),
    );
  }
  app.use(express.json({ limit: "1mb" }));
  if (options.auth) {
    app.use("/api/auth", createAuthRouter(options.auth));
    app.use("/api/workspaces", createWorkspaceRouter(options.auth));
    app.use(
      "/api/workspaces/:workspaceId/documents",
      createDocumentRouter(
        options.auth,
        options.signSource ??
          (async () => {
            throw new Error("Storage unavailable");
          }),
        options.requestUploadRecovery,
        options.requestDeletionRecovery,
      ),
    );
  }

  // Unmatched routes return the consistent error shape.
  app.use((_req, res) => {
    res.status(404).json({
      error: { code: "NOT_FOUND", message: "Resource not found" },
    });
  });

  app.use(createErrorHandler(logger));

  return app;
}
