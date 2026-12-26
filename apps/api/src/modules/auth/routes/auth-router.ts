import { Router, type ErrorRequestHandler } from "express";
import rateLimit from "express-rate-limit";
import { createAuthController } from "../controllers/auth-controller.js";
import type { AuthOptions } from "../auth-options.js";

export function createAuthRouter(options: AuthOptions): Router {
  const router = Router();
  const controller = createAuthController(options);
  const limited = rateLimit({
    windowMs: 15 * 60_000,
    limit: 30,
    standardHeaders: "draft-7",
    legacyHeaders: false,
  });
  const accountLimit = rateLimit({
    windowMs: 15 * 60_000,
    limit: 10,
    skipSuccessfulRequests: true,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    keyGenerator: (req) => {
      const email: unknown = req.body?.email;
      return typeof email === "string" && email.length <= 254
        ? `account:${email.trim().toLowerCase()}`
        : "account:invalid";
    },
  });
  router.use((_req, res, next) => {
    res.setHeader("Cache-Control", "no-store");
    next();
  });
  router.use((req, res, next) => {
    if (req.method === "GET") return next();
    const origin = req.get("Origin");
    if (!origin || !options.origins.includes(origin) || req.get("X-MindFlow-Request") !== "1") {
      res.status(403).json({ error: { code: "FORBIDDEN", message: "Request rejected" } });
      return;
    }
    next();
  });
  router.post("/register", limited, controller.register);
  router.post("/login", limited, accountLimit, controller.login);
  router.post("/refresh", limited, controller.refresh);
  router.get("/me", controller.me);
  router.post("/logout", controller.logout);
  router.get("/profile", controller.profile);
  router.get("/theme", controller.theme);
  router.post("/theme", controller.updateTheme);
  router.post("/profile", controller.updateProfile);
  router.post("/sessions/others", controller.revokeOthers);
  router.post("/deletion", limited, controller.requestDeletion);
  // Database errors may embed submitted account data; never pass them to the shared logger.
  const sanitizeError: ErrorRequestHandler = (_error, _req, _res, next) => {
    next(new Error("Authentication operation failed"));
  };
  router.use(sanitizeError);
  return router;
}
