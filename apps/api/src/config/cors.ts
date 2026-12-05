import type { CorsOptions } from "cors";

/**
 * Explicit CORS policy. Wildcard origins are never used for an authenticated API
 * (WORKFLOW.md §21.2). Origins come from configuration.
 */
export function buildCorsOptions(origins: string[]): CorsOptions {
  return {
    origin(origin, callback) {
      // Same-origin / non-browser requests (no Origin header) are allowed.
      if (!origin) {
        callback(null, true);
        return;
      }
      callback(null, origins.includes(origin));
    },
    credentials: true,
  };
}
