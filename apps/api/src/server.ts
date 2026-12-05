import { createLogger } from "@mindflow/observability";
import { createApp } from "./app.js";
import { env } from "./config/env.js";

const logger = createLogger({
  service: "api",
  environment: env.NODE_ENV,
});

const app = createApp({ logger, corsOrigins: env.CORS_ORIGINS });

const server = app.listen(env.PORT, () => {
  logger.info({ port: env.PORT }, "api listening");
});

const SHUTDOWN_TIMEOUT_MS = 10_000;

function shutdown(signal: string): void {
  logger.info({ signal }, "shutting down");

  const forceExit = setTimeout(() => {
    logger.error("graceful shutdown timed out, forcing exit");
    process.exit(1);
  }, SHUTDOWN_TIMEOUT_MS);
  forceExit.unref();

  server.close((err) => {
    if (err) {
      logger.error({ err }, "error during shutdown");
      process.exit(1);
    }
    logger.info("shutdown complete");
    process.exit(0);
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
