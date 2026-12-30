import type { createDatabase } from "@mindflow/database";
import type { Logger } from "@mindflow/observability";
import type { UploadStorage } from "../storage/upload-storage.js";
import { claimDeletion, cleanupDeletion } from "./document-delete-cleanup.js";

export function createDocumentDeletionRunner(
  database: ReturnType<typeof createDatabase>,
  storage: UploadStorage,
  logger: Logger,
) {
  let running: Promise<void> | undefined;
  let pending = false;
  let stopped = false;
  let cursor: string | undefined;
  async function scan() {
    const now = (await database.$queryRaw<{ now: Date }[]>`SELECT clock_timestamp() AS now`)[0]
      ?.now;
    if (!now) throw new Error("Database clock unavailable");
    const jobs = await database.documentDeletionJob.findMany({
      where: {
        state: { in: ["pending", "failed"] },
        ...(cursor ? { documentId: { gt: cursor } } : {}),
        AND: [
          { OR: [{ leaseExpiresAt: null }, { leaseExpiresAt: { lte: now } }] },
          { OR: [{ nextRetryAt: null }, { nextRetryAt: { lte: now } }] },
        ],
      },
      select: { documentId: true, workspaceId: true },
      orderBy: { documentId: "asc" },
      take: 25,
    });
    for (const job of jobs) {
      if (stopped) break;
      try {
        const lease = await claimDeletion(database, job.workspaceId, job.documentId);
        if (lease) await cleanupDeletion(database, storage, lease);
      } catch {
        logger.warn("Document deletion cleanup failed; it will be retried");
      }
    }
    cursor = jobs.length === 25 ? jobs[jobs.length - 1]!.documentId : undefined;
    if (cursor) pending = true;
  }
  const tick = () => {
    if (stopped) return;
    if (running) {
      pending = true;
      return;
    }
    running = scan()
      .catch(() => logger.warn("Document deletion scan failed; it will be retried"))
      .finally(() => {
        running = undefined;
        if (!stopped && pending) {
          pending = false;
          tick();
        }
      });
  };
  return {
    requestScan: tick,
    start() {
      tick();
      const timer = setInterval(tick, 60_000);
      timer.unref();
      return async () => {
        stopped = true;
        clearInterval(timer);
        await running;
      };
    },
  };
}
