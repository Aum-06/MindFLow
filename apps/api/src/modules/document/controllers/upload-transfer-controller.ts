import { createHash } from "node:crypto";
import type { RequestHandler } from "express";
import type { createDatabase } from "@mindflow/database";
import type { SessionClaims } from "../../auth/security/tokens.js";
import type { UploadStorage } from "../storage/upload-storage.js";
import { claimUploadSlot } from "../services/upload-claim-service.js";
import {
  createUploadAttemptService,
  type UploadLease,
} from "../services/upload-attempt-service.js";
import { reconcileCompletion } from "../services/upload-reconcile-completion.js";
import { documentIdentifier } from "../validation/document-inputs.js";
import { admitUploadContentWithValidation } from "../validation/content-admission.js";
import { readUpload, UploadReadError } from "../validation/read-upload.js";
import { uploadGate } from "../validation/upload-gate.js";

type Database = ReturnType<typeof createDatabase>;

/** Provider errors deliberately leave a durable attempt for fenced recovery. */
export function createUploadTransferController(
  database: Database,
  storage?: UploadStorage,
): RequestHandler {
  return async (req, res) => {
    if (res.writableEnded || res.destroyed) return;
    const workspace = documentIdentifier.safeParse(req.params.workspaceId);
    const batch = documentIdentifier.safeParse(req.params.batchId);
    const slot = documentIdentifier.safeParse(req.params.slotId);
    const reject = (status: number, code: string, message: string) => {
      if (res.writableEnded || res.destroyed || res.headersSent) return;
      if (!req.readableEnded) res.setHeader("Connection", "close");
      res.status(status).json({ error: { code, message } });
    };
    if (!workspace.success || !batch.success || !slot.success) {
      reject(404, "NOT_FOUND", "Resource not found");
      return;
    }
    if (!req.is("application/octet-stream")) {
      reject(415, "INVALID_CONTENT_TYPE", "Send file bytes as application/octet-stream.");
      return;
    }
    if (!storage) {
      reject(503, "UPLOAD_UNAVAILABLE", "Upload is temporarily unavailable.");
      return;
    }
    const release = uploadGate.tryAcquire();
    if (!release) {
      reject(503, "UPLOAD_BUSY", "Upload is busy. Try again shortly.");
      return;
    }
    let lease: UploadLease | undefined;
    try {
      const claims = res.locals.workspaceClaims as SessionClaims;
      const claim = await claimUploadSlot(database, workspace.data, batch.data, slot.data, claims);
      if (res.writableEnded || res.destroyed) {
        if (claim.kind === "claimed") {
          await createUploadAttemptService(database).closeBeforeStorage(
            {
              batchId: batch.data,
              slotId: slot.data,
              attemptId: claim.attemptId,
              owner: claim.owner,
              generation: claim.generation,
            },
            "retryable",
          );
        }
        return;
      }
      if (claim.kind === "denied") return reject(404, "NOT_FOUND", "Resource not found");
      if (claim.kind === "expired")
        return reject(410, "UPLOAD_REFERENCE_EXPIRED", "Select the files again.");
      if (claim.kind === "deleted")
        return reject(410, "UPLOAD_DOCUMENT_DELETED", "This document was deleted.");
      if (claim.kind === "busy")
        return reject(409, "UPLOAD_PENDING", "Checking upload. Try again shortly.");
      if (claim.kind === "rejected")
        return reject(422, "UPLOAD_REJECTED", "This file was rejected.");
      if (claim.kind === "stored") {
        const bytes = await readUpload(req);
        const hash = createHash("sha256").update(bytes).digest("hex");
        const current = await claimUploadSlot(
          database,
          workspace.data,
          batch.data,
          slot.data,
          claims,
        );
        if (current.kind === "denied") return reject(404, "NOT_FOUND", "Resource not found");
        if (current.kind === "expired")
          return reject(410, "UPLOAD_REFERENCE_EXPIRED", "Select the files again.");
        if (current.kind === "deleted")
          return reject(410, "UPLOAD_DOCUMENT_DELETED", "This document was deleted.");
        if (current.kind !== "stored") return reject(503, "UPLOAD_PENDING", "Checking upload.");
        if (hash !== current.contentHash)
          return reject(409, "UPLOAD_CONFLICT", "This slot contains a different file.");
        if (res.writableEnded || res.destroyed) return;
        res.json({ state: "stored", documentId: current.documentId });
        return;
      }
      lease = {
        batchId: batch.data,
        slotId: slot.data,
        attemptId: claim.attemptId,
        owner: claim.owner,
        generation: claim.generation,
      };
      const attempts = createUploadAttemptService(database);
      let bytes: Buffer;
      try {
        bytes = await readUpload(req);
      } catch (error) {
        const reason = error instanceof UploadReadError ? error.reason : "interrupted";
        const outcome =
          reason === "empty"
            ? "EMPTY_FILE"
            : reason === "too_large"
              ? "FILE_TOO_LARGE"
              : "retryable";
        const closed = await attempts.closeBeforeStorage(lease, outcome);
        if (closed === "lease_lost") return reject(503, "UPLOAD_PENDING", "Checking upload.");
        if (closed === "conflict")
          return reject(409, "UPLOAD_CONFLICT", "This slot contains a different file.");
        return reject(
          reason === "too_large" ? 413 : reason === "empty" ? 422 : 503,
          "UPLOAD_REJECTED",
          reason === "too_large"
            ? "The file exceeds the size limit."
            : reason === "empty"
              ? "The file is empty."
              : "Upload was interrupted. Try again.",
        );
      }
      const admission = await admitUploadContentWithValidation(claim.displayName, bytes);
      if (admission.kind !== "admitted") {
        const closed = await attempts.closeBeforeStorage(
          lease,
          admission.kind === "invalid" ? "INVALID_CONTENT" : "retryable",
        );
        if (closed === "lease_lost") return reject(503, "UPLOAD_PENDING", "Checking upload.");
        if (closed === "conflict")
          return reject(409, "UPLOAD_CONFLICT", "This slot contains a different file.");
        return reject(
          admission.kind === "invalid" ? 422 : 503,
          admission.kind === "invalid" ? "INVALID_CONTENT" : "VALIDATION_UNAVAILABLE",
          admission.kind === "invalid"
            ? "The file contents do not match a supported format."
            : "This file type cannot be validated right now.",
        );
      }
      const recorded = await attempts.recordContent(lease, admission.value);
      if (recorded === "lease_lost") return reject(503, "UPLOAD_PENDING", "Checking upload.");
      if (recorded !== "ok")
        return reject(
          recorded === "conflict" ? 409 : 422,
          recorded === "conflict" ? "UPLOAD_CONFLICT" : "UPLOAD_REJECTED",
          "The file does not match this upload slot.",
        );
      const uploadId = await storage.initiate(claim.objectKey, claim.attemptId);
      if (!(await attempts.recordUploadId(lease, uploadId)))
        return reject(503, "UPLOAD_PENDING", "Checking upload.");
      const etag = await storage.uploadPart(claim.objectKey, uploadId, bytes);
      if (!(await attempts.recordCompletion(lease, etag)))
        return reject(503, "UPLOAD_PENDING", "Checking upload.");
    } catch (error) {
      if (error instanceof UploadReadError && !lease) {
        if (error.reason === "timeout" || error.reason === "interrupted")
          return reject(503, "UPLOAD_RETRYABLE", "Upload was interrupted. Try again.");
        return reject(
          error.reason === "too_large" ? 413 : 422,
          "UPLOAD_REJECTED",
          "The file cannot be accepted.",
        );
      }
      return reject(503, "UPLOAD_PENDING", "Checking upload. Try again shortly.");
    } finally {
      release();
    }
    if (!lease) return;
    try {
      const result = await reconcileCompletion(database, storage, lease);
      if (result.kind === "stored") {
        if (res.writableEnded || res.destroyed) return;
        res.json({ state: "stored", documentId: result.documentId });
        return;
      }
    } catch {
      // A failed completion response cannot establish whether the provider committed.
    }
    reject(503, "UPLOAD_PENDING", "Checking upload. Try again shortly.");
  };
}
