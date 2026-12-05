import { z } from "zod";

export const nodeEnvSchema = z.enum(["development", "test", "production"]);

export const baseEnvSchema = z.object({
  NODE_ENV: nodeEnvSchema.default("development"),
});

export type NodeEnv = z.infer<typeof nodeEnvSchema>;

/**
 * Parse and validate environment variables, failing fast with an aggregated, readable error.
 * Never log the parsed values (they may contain secrets).
 */
export function parseEnv<T extends z.ZodType>(
  schema: T,
  source: NodeJS.ProcessEnv = process.env,
): z.infer<T> {
  const result = schema.safeParse(source);
  if (!result.success) {
    const details = result.error.issues
      .map((issue) => `  - ${issue.path.join(".") || "(root)"}: ${issue.message}`)
      .join("\n");
    throw new Error(`Invalid environment configuration:\n${details}`);
  }
  return result.data;
}
