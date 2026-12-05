import rateLimit from "express-rate-limit";

/**
 * Baseline rate limiter. Sensitive endpoints (auth, uploads, AI, research, workflows) should
 * apply stricter, route-specific limits when those routes exist (WORKFLOW.md §5.5).
 */
export const defaultRateLimiter = rateLimit({
  windowMs: 60_000,
  limit: 120,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: {
    error: { code: "RATE_LIMITED", message: "Too many requests" },
  },
});
