CREATE TYPE "DocumentDeletionState" AS ENUM ('pending', 'failed', 'complete');
ALTER TABLE "Document" ADD COLUMN "deletionRequestedAt" TIMESTAMPTZ(3);

CREATE TABLE "DocumentDeletionJob" (
  "documentId" UUID PRIMARY KEY,
  "workspaceId" UUID NOT NULL,
  "documentRefId" UUID,
  "objectKey" TEXT,
  "state" "DocumentDeletionState" NOT NULL DEFAULT 'pending',
  "leaseOwner" UUID,
  "leaseGeneration" INTEGER NOT NULL DEFAULT 0,
  "leaseExpiresAt" TIMESTAMPTZ(3),
  "nextRetryAt" TIMESTAMPTZ(3),
  "retryCount" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "completedAt" TIMESTAMPTZ(3),
  CONSTRAINT "DocumentDeletionJob_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "DocumentDeletionJob_document_scope_fkey" FOREIGN KEY ("documentRefId", "workspaceId") REFERENCES "Document"("id", "workspaceId") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "DocumentDeletionJob_reference_check" CHECK ("documentRefId" IS NULL OR "documentRefId" = "documentId"),
  CONSTRAINT "DocumentDeletionJob_counters_check" CHECK ("leaseGeneration" >= 0 AND "retryCount" >= 0),
  CONSTRAINT "DocumentDeletionJob_state_check" CHECK (
    ("state" = 'complete' AND "documentRefId" IS NULL AND "objectKey" IS NULL AND "completedAt" IS NOT NULL)
    OR ("state" <> 'complete' AND "documentRefId" IS NOT NULL AND "objectKey" IS NOT NULL AND "completedAt" IS NULL)
  )
);
CREATE UNIQUE INDEX "DocumentDeletionJob_documentRefId_key" ON "DocumentDeletionJob"("documentRefId");
CREATE UNIQUE INDEX "DocumentDeletionJob_documentRefId_workspaceId_key" ON "DocumentDeletionJob"("documentRefId", "workspaceId");
CREATE INDEX "DocumentDeletionJob_state_nextRetryAt_leaseExpiresAt_idx" ON "DocumentDeletionJob"("state", "nextRetryAt", "leaseExpiresAt");

ALTER TABLE "DocumentUploadSlot" DROP CONSTRAINT "DocumentUploadSlot_stored_document_check";
ALTER TABLE "DocumentUploadSlot" ADD CONSTRAINT "DocumentUploadSlot_stored_document_check" CHECK (
  ("state" = 'stored' AND "documentId" IS NOT NULL AND "storedObjectKey" IS NOT NULL AND "storedAttemptId" IS NOT NULL AND "storedAttemptState" IS NOT NULL AND "storedAttemptState" = 'stored' AND "contentHash" IS NOT NULL)
  OR ("state" = 'deleted' AND "documentId" IS NULL AND "storedObjectKey" IS NOT NULL AND "storedAttemptId" IS NOT NULL AND "storedAttemptState" IS NOT NULL AND "storedAttemptState" = 'stored' AND "contentHash" IS NOT NULL)
  OR ("state" NOT IN ('stored', 'deleted') AND "documentId" IS NULL AND "storedObjectKey" IS NULL AND "storedAttemptId" IS NULL AND "storedAttemptState" IS NULL)
);
