import type { RequestHandler } from "express";
import type { createDatabase } from "@mindflow/database";
import type { SessionClaims } from "../../auth/security/tokens.js";
import { createWorkspaceService } from "../services/workspace-service.js";
import {
  createWorkspaceInput,
  workspaceId,
  workspaceSettingsInput,
} from "../validation/workspace-inputs.js";

const denied = { error: { code: "NOT_FOUND", message: "Resource not found" } };

export function createWorkspaceController(database: ReturnType<typeof createDatabase>) {
  const service = createWorkspaceService(database);
  const createWorkspace =
    (firstOnly: boolean): RequestHandler =>
    async (req, res) => {
      const parsed = createWorkspaceInput.safeParse(req.body);
      if (!parsed.success) {
        res
          .status(400)
          .json({ error: { code: "INVALID_INPUT", message: "Check workspace values" } });
        return;
      }
      const claims = res.locals.workspaceClaims as SessionClaims;
      const workspace = await service.create(claims, parsed.data, firstOnly);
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
      res.status(201).json(workspace);
    };
  const list: RequestHandler = async (_req, res) => {
    const claims = res.locals.workspaceClaims as SessionClaims;
    res.json(await service.list(claims.userId));
  };
  const detail: RequestHandler = async (req, res) => {
    const id = workspaceId.safeParse(req.params.id);
    if (!id.success) {
      res.status(400).json({ error: { code: "INVALID_INPUT", message: "Invalid workspace ID" } });
      return;
    }
    const claims = res.locals.workspaceClaims as SessionClaims;
    const workspace = await service.find(claims.userId, id.data);
    if (!workspace) {
      res.status(404).json(denied);
      return;
    }
    res.json(workspace);
  };
  const updateSettings: RequestHandler = async (req, res) => {
    const parsed = workspaceSettingsInput.safeParse(req.body);
    const id = workspaceId.safeParse(req.params.id);
    if (!id.success || !parsed.success) {
      res.status(400).json({ error: { code: "INVALID_INPUT", message: "Check workspace values" } });
      return;
    }
    const claims = res.locals.workspaceClaims as SessionClaims;
    const result = await service.updateSettings(claims, id.data, parsed.data);
    if (result === "signed_out") {
      res.status(401).json({ error: { code: "UNAUTHENTICATED", message: "Sign in required" } });
    } else if (!result) res.status(404).json(denied);
    else res.json(result);
  };
  return { createWorkspace, list, detail, updateSettings };
}
