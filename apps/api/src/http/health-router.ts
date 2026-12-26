import { Router } from "express";
import rateLimit from "express-rate-limit";

export function createHealthRouter(checkDatabase: () => Promise<void>): Router {
  const router = Router();
  const readinessLimiter = rateLimit({
    windowMs: 60_000,
    limit: 120,
    standardHeaders: "draft-7",
    legacyHeaders: false,
  });
  let probe: Promise<void> | undefined;
  router.get("/health", (_req, res) => {
    res.json({ status: "ok" });
  });
  router.get("/ready", readinessLimiter, async (_req, res) => {
    try {
      probe ??= Promise.resolve()
        .then(checkDatabase)
        .finally(() => {
          probe = undefined;
        });
      await probe;
      res.json({ status: "ready", dependencies: { database: "up" } });
    } catch {
      res.status(503).json({ status: "not_ready", dependencies: { database: "down" } });
    }
  });
  return router;
}
