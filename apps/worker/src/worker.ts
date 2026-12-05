import { createLogger } from "@mindflow/observability";
import { env } from "./config/env.js";

/**
 * MindFlow worker entrypoint.
 *
 * Background processing uses BullMQ + Redis (see WORKFLOW.md §10). Queues are registered here as
 * processors are implemented; processors MUST be idempotent because BullMQ provides at-least-once
 * delivery. No queue is connected yet — this is the application skeleton only.
 */
export const QUEUES = [
  "document-ingestion",
  "document-reprocessing",
  "document-deletion",
  "embedding-generation",
  "research-execution",
  "workflow-execution",
  "notifications",
] as const;

export type QueueName = (typeof QUEUES)[number];

const logger = createLogger({ service: "worker", environment: env.NODE_ENV });

let shuttingDown = false;

function shutdown(signal: string, code = 0): void {
  if (shuttingDown) return;
  shuttingDown = true;
  logger.info({ signal }, "shutting down worker");
  // Close queue connections and drain in-flight jobs here once BullMQ is wired in.
  process.exit(code);
}

function main(): void {
  logger.info({ queues: QUEUES }, "worker started — no queues registered yet");

  process.on("SIGINT", () => shutdown("SIGINT"));
  process.on("SIGTERM", () => shutdown("SIGTERM"));
  process.on("unhandledRejection", (reason) => {
    logger.error({ reason }, "unhandled promise rejection");
  });
  process.on("uncaughtException", (err) => {
    logger.error({ err }, "uncaught exception");
    shutdown("uncaughtException", 1);
  });
}

main();
