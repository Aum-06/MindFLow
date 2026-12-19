import { Router } from "express";

export const healthRouter = Router();

/**
 * Liveness: is the process running? (architecture §26.1)
 * Readiness and dependency checks are added when those dependencies exist.
 */
healthRouter.get("/health", (_req, res) => {
  res.json({ status: "ok" });
});

/**
 * Readiness: can the process serve its intended workload?
 * Currently has no external dependencies; extend when the database/queue are wired in.
 */
healthRouter.get("/ready", (_req, res) => {
  res.json({ status: "ready", dependencies: {} });
});
