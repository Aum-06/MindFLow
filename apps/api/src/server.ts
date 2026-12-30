import { createLogger } from "@mindflow/observability";
import { createDatabase } from "@mindflow/database";
import { createApp } from "./app/create-app.js";
import { hashPassword } from "./modules/auth/security/passwords.js";
import { loadEnv } from "./config/env.js";
import { createSourceSigner } from "./modules/document/storage/source-storage.js";
import { createUploadRetentionRunner } from "./modules/document/services/upload-retention-runner.js";
import { createUploadRecoveryRunner } from "./modules/document/services/upload-recovery-runner.js";
import { createUploadStorage } from "./modules/document/storage/upload-storage.js";
import { createDocumentDeletionRunner } from "./modules/document/services/document-delete-runner.js";

const env = loadEnv();
const database = createDatabase(env.DATABASE_URL);
if (env.AUTH_ALLOWED_ORIGINS.length === 0)
  throw new Error("Authentication configuration is incomplete");
const dummyHash = await hashPassword(crypto.randomUUID());

const logger = createLogger({
  service: "api",
  environment: env.NODE_ENV,
});
const stopUploadRetention = createUploadRetentionRunner(database, logger).start();
const uploadStorage = createUploadStorage({
  accountId: env.R2_ACCOUNT_ID,
  accessKeyId: env.R2_ACCESS_KEY_ID,
  secretAccessKey: env.R2_SECRET_ACCESS_KEY,
  bucket: env.R2_BUCKET,
});
const uploadRecovery = createUploadRecoveryRunner(database, uploadStorage, logger);
const stopUploadRecovery = uploadRecovery.start();
const deletionRecovery = createDocumentDeletionRunner(database, uploadStorage, logger);
const stopDeletionRecovery = deletionRecovery.start();

const app = createApp({
  logger,
  corsOrigins: env.CORS_ORIGINS,
  requestUploadRecovery: uploadRecovery.requestScan,
  requestDeletionRecovery: deletionRecovery.requestScan,
  uploadStorage,
  signSource: createSourceSigner({
    accountId: env.R2_ACCOUNT_ID,
    accessKeyId: env.R2_ACCESS_KEY_ID,
    secretAccessKey: env.R2_SECRET_ACCESS_KEY,
    bucket: env.R2_BUCKET,
  }),
  auth: {
    database,
    tokens: {
      key: new TextEncoder().encode(env.AUTH_JWT_SECRET),
      issuer: "mindflow",
      audience: "mindflow-api",
    },
    origins: env.AUTH_ALLOWED_ORIGINS,
    secureCookies: env.NODE_ENV === "production",
    dummyHash,
  },
  checkDatabase: async () => {
    await database.$queryRaw`SELECT 1`;
  },
});

const server = app.listen(env.PORT, () => {
  logger.info({ port: env.PORT }, "api listening");
});

const SHUTDOWN_TIMEOUT_MS = 10_000;
let shuttingDown = false;

function shutdown(signal: string): void {
  if (shuttingDown) return;
  shuttingDown = true;
  logger.info({ signal }, "shutting down");

  const forceExit = setTimeout(() => {
    logger.error("graceful shutdown timed out, forcing exit");
    process.exit(1);
  }, SHUTDOWN_TIMEOUT_MS);
  forceExit.unref();

  server.close(async (err) => {
    if (err) {
      logger.error({ err }, "error during shutdown");
    }
    try {
      await stopUploadRetention();
      await stopUploadRecovery();
      await stopDeletionRecovery();
      await database.$disconnect();
      logger.info("shutdown complete");
      process.exit(err ? 1 : 0);
    } catch {
      logger.error("database disconnect failed");
      process.exit(1);
    }
  });
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("unhandledRejection", (reason) => {
  logger.error({ reason }, "unhandled promise rejection");
});
process.on("uncaughtException", (err) => {
  logger.error({ err }, "uncaught exception");
  shutdown("uncaughtException");
});
