import type { RequestHandler } from "express";
import type { createDatabase } from "@mindflow/database";
import type { SessionClaims } from "../../auth/security/tokens.js";
import { createUploadBatchService } from "../services/upload-batch-service.js";
import { documentIdentifier } from "../validation/document-inputs.js";
import { uploadManifestSchema } from "../validation/upload-manifest.js";

type BatchView = {
  id: string;
  expiresAt: Date;
  slots: {
    id: string;
    position: number;
    displayName: string;
    declaredSize: bigint;
    state: string;
    rejectionCode: string | null;
    documentId: string | null;
  }[];
};

function present(batch: BatchView, canUpload = true) {
  return {
    id: batch.id,
    expiresAt: batch.expiresAt,
    files: batch.slots.map((slot) => ({
      id: slot.id,
      position: slot.position,
      name: slot.displayName,
      size: Number(slot.declaredSize),
      state: !canUpload && ["pending", "retryable"].includes(slot.state) ? "rejected" : slot.state,
      error:
        !canUpload && ["pending", "retryable"].includes(slot.state)
          ? "UPLOAD_PERMISSION_REVOKED"
          : slot.rejectionCode,
      documentId: slot.documentId,
    })),
  };
}

export function createUploadBatchController(
  database: ReturnType<typeof createDatabase>,
  requestRecovery: (workspaceId: string, batchId: string) => void = () => {},
) {
  const service = createUploadBatchService(database);
  const create: RequestHandler = async (req, res) => {
    const workspaceId = documentIdentifier.safeParse(
      (req.params as Record<string, string>).workspaceId,
    );
    const manifest = uploadManifestSchema.safeParse(req.body);
    if (!workspaceId.success || !manifest.success) {
      res.status(400).json({
        error: {
          code: "INVALID_MANIFEST",
          message: "Choose one to ten files with valid names and sizes.",
        },
      });
      return;
    }
    const result = await service.create(
      workspaceId.data,
      res.locals.workspaceClaims as SessionClaims,
      req.get("Idempotency-Key") ?? "",
      manifest.data.files,
    );
    if (result.kind === "invalid" || result.kind === "expired") {
      res.status(result.kind === "expired" ? 410 : 400).json({
        error: {
          code: result.kind === "expired" ? "UPLOAD_REFERENCE_EXPIRED" : "INVALID_UPLOAD_REFERENCE",
          message:
            result.kind === "expired"
              ? "This upload has expired. Select the files again."
              : "Invalid upload reference.",
        },
      });
      return;
    }
    if (result.kind === "denied") {
      res.status(404).json({ error: { code: "NOT_FOUND", message: "Resource not found" } });
      return;
    }
    if (result.kind === "conflict") {
      res.status(409).json({
        error: {
          code: "UPLOAD_CONFLICT",
          message: "This upload reference belongs to a different selection.",
        },
      });
      return;
    }
    if (result.kind === "ok" && result.batch) {
      res.status(200).json(present(result.batch));
      return;
    }
    throw new Error("Unexpected upload batch result");
  };
  const status: RequestHandler = async (req, res) => {
    const workspaceId = documentIdentifier.safeParse(
      (req.params as Record<string, string>).workspaceId,
    );
    const batchId = documentIdentifier.safeParse(req.params.batchId);
    const claims = res.locals.workspaceClaims as SessionClaims;
    const result =
      workspaceId.success && batchId.success
        ? await service.status(workspaceId.data, batchId.data, claims)
        : null;
    if (!result) {
      res.status(404).json({ error: { code: "NOT_FOUND", message: "Resource not found" } });
      return;
    }
    requestRecovery(result.batch.workspaceId, result.batch.id);
    res.json(present(result.batch, result.canUpload));
  };
  return { create, status };
}
