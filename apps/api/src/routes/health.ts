import { Router } from "express";
import { prisma } from "@mindflow/database";

/** Resolves when a dependency is reachable; rejects otherwise. */
export type ReadinessCheck = () => Promise<void>;

/** Lightweight database probe — a single statement, no business query (S1 §4.7). */
export const databaseCheck: ReadinessCheck = async () => {
  await prisma.$queryRaw`SELECT 1`;
};

/**
 * Health routes (ENGINEERING_STANDARDS §7).
 *
 * `/health` (liveness) stays dependency-free. `/ready` (readiness) verifies the database and
 * returns 503 when it is unreachable. The check is injected so tests can exercise both outcomes.
 */
export function createHealthRouter(checkDatabase: ReadinessCheck = databaseCheck): Router {
  const router = Router();

  router.get("/health", (_req, res) => {
    res.json({ status: "ok" });
  });

  router.get("/ready", async (_req, res) => {
    try {
      await checkDatabase();
      res.json({ status: "ready", dependencies: { database: "up" } });
    } catch {
      res.status(503).json({ status: "not_ready", dependencies: { database: "down" } });
    }
  });

  return router;
}
