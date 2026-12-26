import type { RequestHandler } from "express";
import type { AuthOptions } from "../../auth/auth-options.js";
import { createAuthService } from "../../auth/services/auth-service.js";

export function requireWorkspaceSession(options: AuthOptions): RequestHandler {
  const service = createAuthService(options.database, options.tokens, options.dummyHash);
  return async (req, res, next) => {
    if (
      req.method !== "GET" &&
      (!options.origins.includes(req.get("Origin") ?? "") || req.get("X-MindFlow-Request") !== "1")
    ) {
      res.status(403).json({ error: { code: "FORBIDDEN", message: "Request rejected" } });
      return;
    }
    const token = (req.headers.cookie ?? "")
      .split(";")
      .map((part) => part.trim())
      .find((part) => part.startsWith("mindflow_access="))
      ?.slice("mindflow_access=".length);
    const claims = await service.identify(token, "access");
    if (!claims) {
      res.status(401).json({ error: { code: "UNAUTHENTICATED", message: "Sign in required" } });
      return;
    }
    const expectedUser = req.get("X-MindFlow-Expected-User");
    if (req.method !== "GET" && expectedUser && expectedUser !== claims.userId) {
      res.status(409).json({ error: { code: "IDENTITY_CHANGED", message: "Account changed" } });
      return;
    }
    res.locals.workspaceClaims = claims;
    res.setHeader("X-MindFlow-User", claims.userId);
    next();
  };
}
