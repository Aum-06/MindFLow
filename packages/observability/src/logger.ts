import { pino, type Logger, type LoggerOptions } from "pino";

/** Fields that must never appear in logs (WORKFLOW.md §14.3). */
const REDACT_PATHS = [
  "req.headers.authorization",
  "req.headers.cookie",
  'req.headers["x-api-key"]',
  "res.headers['set-cookie']",
  "password",
  "token",
  "secret",
  "apiKey",
  "*.password",
  "*.token",
  "*.secret",
  "*.apiKey",
];

export interface LoggerContext {
  service: string;
  environment: string;
  level?: string;
}

/**
 * Build a Pino logger with a redaction policy and safe defaults.
 *
 * JSON output is used in deployed environments; `pino-pretty` is opt-in for local
 * development only and is never enabled in production.
 */
export function createLogger(ctx: LoggerContext): Logger {
  const isProduction = ctx.environment === "production";
  const isTest = ctx.environment === "test";

  const options: LoggerOptions = {
    level: ctx.level ?? (isTest ? "silent" : isProduction ? "info" : "debug"),
    base: {
      service: ctx.service,
      environment: ctx.environment,
    },
    redact: {
      paths: REDACT_PATHS,
      remove: true,
    },
    timestamp: pino.stdTimeFunctions.isoTime,
  };

  if (!isProduction && !isTest) {
    options.transport = {
      target: "pino-pretty",
      options: { colorize: true, translateTime: "SYS:standard", ignore: "pid,hostname" },
    };
  }

  return pino(options);
}

/** A logger that emits nothing — intended for tests. */
export function createSilentLogger(): Logger {
  return pino({ level: "silent" });
}

export type { Logger };
