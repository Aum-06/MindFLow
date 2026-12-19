import express, { type Express } from "express";
import helmet from "helmet";
import cors from "cors";
import type { Logger } from "@mindflow/observability";
import { buildCorsOptions } from "./config/cors.js";
import { requestContext } from "./middleware/requestContext.js";
import { requestLogger } from "./middleware/requestLogger.js";
import { defaultRateLimiter } from "./middleware/rateLimit.js";
import { createErrorHandler } from "./middleware/errorHandler.js";
import { createHealthRouter, type ReadinessCheck } from "./routes/health.js";

export interface CreateAppOptions {
  logger: Logger;
  corsOrigins: string[];
  /** Readiness probe for the database; defaults to the real Prisma check. */
  checkDatabase?: ReadinessCheck;
}

/**
 * Builds the Express application. Dependencies are injected so tests can supply a silent logger
 * and a controlled set of origins.
 */
export function createApp(options: CreateAppOptions): Express {
  const { logger, corsOrigins, checkDatabase } = options;
  const app = express();

  app.disable("x-powered-by");
  app.use(helmet());
  app.use(cors(buildCorsOptions(corsOrigins)));
  app.use(express.json({ limit: "1mb" }));
  app.use(requestContext);
  app.use(requestLogger(logger));

  app.use(createHealthRouter(checkDatabase));
  app.use(defaultRateLimiter);

  // Unmatched routes return the consistent error shape.
  app.use((_req, res) => {
    res.status(404).json({
      error: { code: "NOT_FOUND", message: "Resource not found" },
    });
  });

  app.use(createErrorHandler(logger));

  return app;
}
