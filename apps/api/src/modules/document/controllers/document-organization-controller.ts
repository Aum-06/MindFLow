import type { RequestHandler } from "express";
import type { createDatabase } from "@mindflow/database";
import type { SessionClaims } from "../../auth/security/tokens.js";
import { createDocumentOrganizationService } from "../services/document-organization-service.js";
import {
  documentEditInput,
  documentIdentifier,
  organizationNameInput,
} from "../validation/document-inputs.js";

export function createDocumentOrganizationController(database: ReturnType<typeof createDatabase>) {
  const service = createDocumentOrganizationService(database);
  const bad = {
    error: { code: "INVALID_INPUT", message: "Check the supplied name or identifiers." },
  };
  const missing = { error: { code: "NOT_FOUND", message: "Resource not found" } };
  const conflict = {
    error: { code: "NAME_CONFLICT", message: "That name is already used in this workspace." },
  };
  const context = (req: Parameters<RequestHandler>[0], res: Parameters<RequestHandler>[1]) => ({
    workspace: documentIdentifier.safeParse((req.params as Record<string, string>).workspaceId),
    user: res.locals.workspaceClaims as SessionClaims,
  });
  const list: RequestHandler = async (req, res) => {
    const { workspace, user } = context(req, res);
    const result = workspace.success ? await service.list(workspace.data, user) : null;
    if (!result) {
      res.status(404).json(missing);
      return;
    }
    res.json(result);
  };
  const create =
    (kind: "collection" | "tag"): RequestHandler =>
    async (req, res) => {
      const { workspace, user } = context(req, res);
      const body = organizationNameInput.safeParse(req.body);
      if (!workspace.success || !body.success) {
        res.status(400).json(bad);
        return;
      }
      try {
        const result = await service.create(workspace.data, user, kind, body.data.name);
        if (!result) {
          res.status(404).json(missing);
          return;
        }
        res.status(201).json(result);
      } catch (error) {
        if (error && typeof error === "object" && "code" in error && error.code === "P2002") {
          res.status(409).json(conflict);
          return;
        }
        throw error;
      }
    };
  const renameCollection: RequestHandler = async (req, res) => {
    const { workspace, user } = context(req, res);
    const id = documentIdentifier.safeParse(req.params.collectionId);
    const body = organizationNameInput.safeParse(req.body);
    if (!workspace.success || !id.success || !body.success) {
      res.status(400).json(bad);
      return;
    }
    try {
      const result = await service.renameCollection(workspace.data, user, id.data, body.data.name);
      if (!result) {
        res.status(404).json(missing);
        return;
      }
      res.json(result);
    } catch (error) {
      if (error && typeof error === "object" && "code" in error && error.code === "P2002") {
        res.status(409).json(conflict);
        return;
      }
      throw error;
    }
  };
  const editDocument: RequestHandler = async (req, res) => {
    const { workspace, user } = context(req, res);
    const id = documentIdentifier.safeParse(req.params.documentId);
    const body = documentEditInput.safeParse(req.body);
    if (!workspace.success || !id.success || !body.success) {
      res.status(400).json(bad);
      return;
    }
    const result = await service.editDocument(workspace.data, user, id.data, body.data);
    if (!result) {
      res.status(404).json(missing);
      return;
    }
    if (result === "conflict") {
      res.status(409).json({
        error: {
          code: "DOCUMENT_CHANGED",
          message: "This document changed. Reload before saving.",
        },
      });
      return;
    }
    res.json(result);
  };
  return {
    list,
    createCollection: create("collection"),
    createTag: create("tag"),
    renameCollection,
    editDocument,
  };
}
