import { z } from "zod";
import { baseEnvSchema, parseEnv } from "@mindflow/validation";

/**
 * API environment contract. Every variable the API reads is declared here and validated
 * at startup (coding-standards §4). Add placeholders to .env.example when you add a variable.
 */
const envSchema = baseEnvSchema.extend({
  PORT: z.coerce.number().int().positive().default(4000),
  /** PostgreSQL connection string (Neon branch). Required — no silent default. */
  DATABASE_URL: z.string().url(),
  /** Comma-separated list of allowed CORS origins. Empty = same-origin only. */
  CORS_ORIGINS: z
    .string()
    .default("")
    .transform((value) =>
      value
        .split(",")
        .map((origin) => origin.trim())
        .filter((origin) => origin.length > 0),
    ),
});

export type ApiEnv = z.infer<typeof envSchema>;

export function loadEnv(source: NodeJS.ProcessEnv = process.env): ApiEnv {
  return parseEnv(envSchema, source);
}

export const env: ApiEnv = loadEnv();
