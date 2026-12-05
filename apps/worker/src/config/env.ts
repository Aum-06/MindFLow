import { z } from "zod";
import { baseEnvSchema, parseEnv } from "@mindflow/validation";

const envSchema = baseEnvSchema.extend({
  /** Redis connection for BullMQ. Optional until queues are wired in. */
  REDIS_URL: z.string().url().optional(),
});

export type WorkerEnv = z.infer<typeof envSchema>;

export function loadEnv(source: NodeJS.ProcessEnv = process.env): WorkerEnv {
  return parseEnv(envSchema, source);
}

export const env: WorkerEnv = loadEnv();
