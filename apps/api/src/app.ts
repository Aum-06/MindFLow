import express, { type Express } from "express";
import helmet from "helmet";
import cors from "cors";
import type { Logger } from "@mindflow/observability";
import { buildCorsOptions } from "./config/cors.js";
import { requestContext } from "./middleware/requestContext.js";
import { requestLogger } from "./middleware/requestLogger.js";
import { defaultRateLimiter } from "./middleware/rateLimit.js";
import { createErrorHandler } from "./middleware/errorHandler.js";
import { createHealthRouter } from "./routes/health.js";
import { createAuthRouter } from "./auth/routes/router.js";
import type { AuthOptions } from "./auth/controllers/controller.js";
import { createWorkspaceRouter } from "./workspace/router.js";

export interface CreateAppOptions {
  logger: Logger;
  corsOrigins: string[];
  checkDatabase: () => Promise<void>;
  auth?: AuthOptions;
}

/**
 * Builds the Express application. Dependencies are injected so tests can supply a silent logger
 * and a controlled set of origins.
 */
export function createApp(options: CreateAppOptions): Express {
  const { logger, corsOrigins } = options;
  const app = express();

  app.disable("x-powered-by");
  app.use(helmet());
  app.use(cors(buildCorsOptions(corsOrigins)));
  app.use(express.json({ limit: "1mb" }));
  app.use(requestContext);
  app.use(requestLogger(logger));

  app.use(createHealthRouter(options.checkDatabase));
  app.use(defaultRateLimiter);
  if (options.auth) {
    app.use("/api/auth", createAuthRouter(options.auth));
    app.use("/api/workspaces", createWorkspaceRouter(options.auth));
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
