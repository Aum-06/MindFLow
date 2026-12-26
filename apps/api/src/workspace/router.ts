import { Router, type ErrorRequestHandler, type RequestHandler } from "express";
import { z } from "zod";
import type { AuthOptions } from "../auth/controllers/controller.js";
import { createAuthService } from "../auth/services/service.js";
import { permitsWorkspaceAction } from "./policy.js";
import { authorizeWorkspace } from "./authorization.js";

const input = z
  .object({
    name: z.string().trim().min(1).max(100),
    description: z.string().trim().max(2000).optional(),
  })
  .strict();
const uuid = z.uuid();
const denied = { error: { code: "NOT_FOUND", message: "Resource not found" } };

export function createWorkspaceRouter(options: AuthOptions): Router {
  const router = Router();
  const service = createAuthService(options.database, options.tokens, options.dummyHash);
  router.use((_req, res, next) => {
    res.setHeader("Cache-Control", "no-store");
    next();
  });
  router.use(async (req, res, next) => {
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
    res.locals.workspaceClaims = claims;
    res.setHeader("X-MindFlow-User", claims.userId);
    next();
  });
  const createWorkspace =
    (firstOnly: boolean): RequestHandler =>
    async (req, res) => {
      const parsed = input.safeParse(req.body);
      if (!parsed.success) {
        res
          .status(400)
          .json({ error: { code: "INVALID_INPUT", message: "Check workspace values" } });
        return;
      }
      const claims = res.locals.workspaceClaims as { userId: string; sessionId: string };
      const workspace = await options.database.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${claims.userId}::uuid FOR UPDATE`;
        const active = await tx.session.count({
          where: {
            id: claims.sessionId,
            userId: claims.userId,
            revokedAt: null,
            expiresAt: { gt: new Date() },
            user: { status: "active" },
          },
        });
        if (!active) return null;
        if (
          firstOnly &&
          (await tx.workspaceMembership.count({ where: { userId: claims.userId } }))
        ) {
          return "already_exists" as const;
        }
        const created = await tx.workspace.create({
          data: {
            name: parsed.data.name,
            description: parsed.data.description ?? null,
            ownerId: claims.userId,
          },
        });
        await tx.workspaceMembership.create({
          data: { workspaceId: created.id, userId: claims.userId, role: "Owner" },
        });
        return created;
      });
      if (!workspace) {
        res.status(401).json({ error: { code: "UNAUTHENTICATED", message: "Sign in required" } });
        return;
      }
      if (workspace === "already_exists") {
        res
          .status(409)
          .json({ error: { code: "WORKSPACE_EXISTS", message: "Choose an existing workspace" } });
        return;
      }
      const { ownerRole: _ownerRole, ...result } = workspace;
      res.status(201).json({ ...result, role: "Owner" });
    };
  router.post("/", createWorkspace(false));
  router.post("/first", createWorkspace(true));
  router.get("/", async (_req, res) => {
    const claims = res.locals.workspaceClaims as { userId: string };
    const memberships = await options.database.workspaceMembership.findMany({
      where: { userId: claims.userId },
      include: { workspace: true },
      orderBy: { workspace: { createdAt: "asc" } },
    });
    res.json(
      memberships
        .filter((member) => permitsWorkspaceAction(member.role, "read"))
        .map(({ workspace: { ownerRole: _ownerRole, ...workspace }, role }) => ({
          ...workspace,
          role,
        })),
    );
  });
  router.get("/:id", async (req, res) => {
    if (!uuid.safeParse(req.params.id).success) {
      res.status(400).json({ error: { code: "INVALID_INPUT", message: "Invalid workspace ID" } });
      return;
    }
    const claims = res.locals.workspaceClaims as { userId: string };
    const membership = await authorizeWorkspace(
      options.database,
      claims.userId,
      req.params.id!,
      "read",
    );
    if (!membership) {
      res.status(404).json(denied);
      return;
    }
    const { ownerRole: _ownerRole, ...workspace } = membership.workspace;
    res.json({ ...workspace, role: membership.role });
  });
  // Database errors may contain submitted workspace text; never pass them to the shared logger.
  const sanitizeError: ErrorRequestHandler = (_error, _req, _res, next) => {
    next(new Error("Workspace operation failed"));
  };
  router.use(sanitizeError);
  return router;
}
