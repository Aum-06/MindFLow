import type { createDatabase } from "@mindflow/database";
import type { Logger } from "@mindflow/observability";
import { expireUploadBatch } from "./upload-retention.js";

type Database = ReturnType<typeof createDatabase>;
type Cursor = { id: string; expiresAt: Date };

/** Process bounded pages, advancing past failures so one unresolved batch cannot starve others. */
export function createUploadRetentionRunner(database: Database, logger: Logger) {
  let cursor: Cursor | undefined;
  let running: Promise<void> | undefined;
  let stopped = false;
  const run = async () => {
    const clock = await database.$queryRaw<{ now: Date }[]>`
      SELECT GREATEST("highWater", clock_timestamp()) AS now FROM "UploadClock" WHERE id = 1`;
    const now = clock[0]?.now;
    if (!now) throw new Error("Upload retention clock unavailable");
    const batches = await database.documentUploadBatch.findMany({
      where: {
        expiresAt: { lte: now },
        ...(cursor
          ? {
              OR: [
                { expiresAt: { gt: cursor.expiresAt } },
                { expiresAt: cursor.expiresAt, id: { gt: cursor.id } },
              ],
            }
          : {}),
      },
      select: {
        id: true,
        workspaceId: true,
        uploaderId: true,
        idempotencyKey: true,
        expiresAt: true,
      },
      orderBy: [{ expiresAt: "asc" }, { id: "asc" }],
      take: 25,
    });
    for (const batch of batches) {
      if (stopped) break;
      cursor = { id: batch.id, expiresAt: batch.expiresAt };
      try {
        await expireUploadBatch(
          database,
          batch.workspaceId,
          batch.uploaderId,
          batch.idempotencyKey,
        );
      } catch {
        logger.warn("Upload retention attempt failed; it will be retried");
      }
    }
    if (batches.length < 25) cursor = undefined;
  };
  const tick = () => {
    if (stopped || running) return;
    running = run()
      .catch(() => logger.warn("Upload retention scan failed; it will be retried"))
      .finally(() => {
        running = undefined;
      });
  };
  return {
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
