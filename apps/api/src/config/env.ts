import { z } from "zod";
import { baseEnvSchema, parseEnv } from "@mindflow/validation";

/**
 * API environment contract. Every variable the API reads is declared here and validated
 * at startup (coding-standards §4). Add placeholders to .env.example when you add a variable.
 */
const envSchema = baseEnvSchema.extend({
  DATABASE_URL: z
    .string()
    .url()
    .refine((url) => /^postgres(ql)?:\/\//i.test(url), "Must be a PostgreSQL URL"),
  PORT: z.coerce.number().int().positive().default(4000),
  AUTH_JWT_SECRET: z.string().min(32),
  R2_ACCOUNT_ID: z.string().default(""),
  R2_ACCESS_KEY_ID: z.string().default(""),
  R2_SECRET_ACCESS_KEY: z.string().default(""),
  R2_BUCKET: z.string().default(""),
  AUTH_ALLOWED_ORIGINS: z
    .string()
    .min(1)
    .transform((value) =>
      value
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean),
    ),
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
