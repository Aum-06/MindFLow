import type { NextFunction, Request, Response } from "express";
import { getRequestId, type Logger } from "@mindflow/observability";
import { isAppError } from "../shared/errors.js";

/**
 * Maps thrown errors to a consistent response shape. 5xx errors are logged with context and
 * returned as a safe generic message; 4xx errors expose their (safe) message.
 */
export function createErrorHandler(logger: Logger) {
  return function errorHandler(
    err: unknown,
    _req: Request,
    res: Response,
    _next: NextFunction,
  ): void {
    const requestId = getRequestId();

    if (
      err &&
      typeof err === "object" &&
      "type" in err &&
      (err.type === "entity.parse.failed" || err.type === "entity.too.large")
    ) {
      res
        .status(400)
        .json({ error: { code: "BAD_REQUEST", message: "Invalid request body", requestId } });
      return;
    }

    if (isAppError(err)) {
      if (err.status >= 500) {
        logger.error({ err, requestId, code: err.code }, "request failed");
      } else {
        logger.warn({ requestId, code: err.code }, "request rejected");
      }

      res.status(err.status).json({
        error: {
          code: err.code,
          message: err.expose ? err.message : "Internal server error",
          details: err.expose ? err.details : undefined,
          requestId,
        },
      });
      return;
    }

    logger.error({ err, requestId }, "unhandled error");
    res.status(500).json({
      error: {
        code: "INTERNAL",
        message: "Internal server error",
        requestId,
      },
    });
  };
}
