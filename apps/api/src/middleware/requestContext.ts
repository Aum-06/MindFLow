import type { NextFunction, Request, Response } from "express";
import { runWithContext } from "@mindflow/observability";

/**
 * Assigns a correlation id to each request, exposes it on the response header, and runs the
 * remainder of the request inside an async context so logs/traces/jobs can read it
 * (WORKFLOW.md §14.4).
 */
export function requestContext(req: Request, res: Response, next: NextFunction): void {
  const incoming = req.header("x-request-id");
  const requestId = incoming && incoming.length > 0 ? incoming : crypto.randomUUID();

  req.requestId = requestId;
  res.setHeader("x-request-id", requestId);

  runWithContext({ requestId }, () => next());
}
