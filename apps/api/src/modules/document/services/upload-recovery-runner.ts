import { uploadTransaction } from "./upload-transaction.js";
import type { createDatabase } from "@mindflow/database";
import type { Logger } from "@mindflow/observability";
import type { UploadStorage } from "../storage/upload-storage.js";
import { lockFencedAttempt, type UploadLease } from "./upload-attempt-service.js";
import { claimRecoveryAttempt } from "./upload-recovery-claim.js";
import { reconcileCompletion } from "./upload-reconcile-completion.js";
import { reconcileIncompleteUpload } from "./upload-reconcile-incomplete.js";
import { reconcileUploadCleanup } from "./upload-reconcile-cleanup.js";

type Database = ReturnType<typeof createDatabase>;

async function deferRecovery(database: Database, lease: UploadLease) {
  await uploadTransaction(database, async (tx) => {
    const attempt = await lockFencedAttempt(tx, lease, ["reconciling"]);
    if (!attempt || !["reconciling", "cleanup"].includes(attempt.state)) return;
    const clock = await tx.$queryRaw<{ now: Date }[]>`SELECT clock_timestamp() AS now`;
    if (!clock[0]) throw new Error("Database clock unavailable");
    const retryCount = Math.min(attempt.retryCount + 1, 1000);
    const delay = Math.min(60_000 * 2 ** Math.min(retryCount - 1, 6), 3_600_000);
    await tx.documentUploadAttempt.update({
      where: { id: attempt.id },
      data: {
        retryCount,
        nextRetryAt: new Date(clock[0].now.getTime() + delay),
        leaseExpiresAt: clock[0].now,
      },
    });
  });
}

/** Bounded scans use fenced claims; unresolved provider outcomes remain durable. */
export function createUploadRecoveryRunner(
  database: Database,
  storage: UploadStorage,
  logger: Logger,
) {
  let cursor: string | undefined;
  let running: Promise<void> | undefined;
  let stopped = false;
  let globalPending = false;
  let lastWasScoped = false;
  const pendingScopes = new Map<string, { workspaceId: string; batchId: string }>();
  async function run(scope?: { workspaceId: string; batchId: string }) {
    const clock = await database.$queryRaw<{ now: Date }[]>`SELECT clock_timestamp() AS now`;
    if (!clock[0]) throw new Error("Database clock unavailable");
    const now = clock[0].now;
    const candidates = await database.documentUploadAttempt.findMany({
      where: {
        state: { in: ["initiating", "transferring", "completing", "reconciling", "cleanup"] },
        AND: [
          { OR: [{ leaseExpiresAt: null }, { leaseExpiresAt: { lte: now } }] },
          { OR: [{ nextRetryAt: null }, { nextRetryAt: { lte: now } }] },
        ],
        ...(scope
          ? { slot: { workspaceId: scope.workspaceId, batchId: scope.batchId } }
          : cursor
            ? { id: { gt: cursor } }
            : {}),
      },
      select: { id: true, slotId: true, slot: { select: { batchId: true, workspaceId: true } } },
      orderBy: { id: "asc" },
      take: 25,
    });
    let index = 0;
    const worker = async () => {
      while (!stopped) {
        const candidate = candidates[index++];
        if (!candidate) return;
        let lease: UploadLease | null = null;
        try {
          lease = await claimRecoveryAttempt(database, {
            workspaceId: candidate.slot.workspaceId,
            batchId: candidate.slot.batchId,
            slotId: candidate.slotId,
            attemptId: candidate.id,
          });
          if (!lease) continue;
          const kind = await uploadTransaction(database, async (tx) => {
            const attempt = await lockFencedAttempt(tx, lease!, ["reconciling"]);
            if (!attempt) return "lost";
            if (!attempt.completionRequested) return "incomplete";
            return attempt.state === "cleanup" ? "cleanup" : "completion";
          });
          const result =
            kind === "incomplete"
              ? await reconcileIncompleteUpload(database, storage, lease)
              : kind === "cleanup"
                ? await reconcileUploadCleanup(database, storage, lease)
                : kind === "completion"
                  ? await reconcileCompletion(database, storage, lease)
                  : { kind: "lease_lost" };
          if (!["stored", "retryable", "lease_lost"].includes(result.kind))
            await deferRecovery(database, lease);
        } catch {
          logger.warn("Upload recovery attempt failed; it will be retried");
          if (lease) {
            try {
              await deferRecovery(database, lease);
            } catch {
              logger.warn("Upload recovery scheduling failed; lease expiry will permit retry");
            }
          }
        }
      }
    };
    await Promise.all(Array.from({ length: Math.min(4, candidates.length) }, () => worker()));
    if (!scope) {
      if (candidates.length) cursor = candidates[candidates.length - 1]!.id;
      if (candidates.length < 25) cursor = undefined;
    }
  }
  const tick = (scope?: { workspaceId: string; batchId: string }) => {
    if (stopped) return;
    if (running) {
      if (!scope) globalPending = true;
      else {
        const key = `${scope.workspaceId}:${scope.batchId}`;
        if (pendingScopes.has(key) || pendingScopes.size < 100) pendingScopes.set(key, scope);
        else logger.warn("Upload recovery queue is full; periodic recovery will retry");
      }
      return;
    }
    lastWasScoped = Boolean(scope);
    running = run(scope)
      .catch(() => logger.warn("Upload recovery scan failed; it will be retried"))
      .finally(() => {
        running = undefined;
        if (stopped) return;
        if (globalPending && (lastWasScoped || pendingScopes.size === 0)) {
          globalPending = false;
          tick();
          return;
        }
        const next = pendingScopes.entries().next().value;
        if (next) {
          pendingScopes.delete(next[0]);
          tick(next[1]);
        }
      });
  };
  return {
    requestScan: (workspaceId: string, batchId: string) => tick({ workspaceId, batchId }),
    requestMaintenance: () => tick(),
    start() {
      tick();
      const timer = setInterval(() => tick(), 60_000);
      timer.unref();
      return async () => {
        stopped = true;
        clearInterval(timer);
        await running;
      };
    },
  };
}
