ALTER TABLE "DocumentUploadSlot" ADD COLUMN "deletedDocumentId" UUID;
CREATE UNIQUE INDEX "DocumentDeletionJob_documentId_workspaceId_key" ON "DocumentDeletionJob"("documentId", "workspaceId");
CREATE UNIQUE INDEX "DocumentUploadSlot_deletedDocumentId_key" ON "DocumentUploadSlot"("deletedDocumentId");
CREATE UNIQUE INDEX "DocumentUploadSlot_deletedDocumentId_workspaceId_key" ON "DocumentUploadSlot"("deletedDocumentId", "workspaceId");
ALTER TABLE "DocumentUploadSlot" ADD CONSTRAINT "DocumentUploadSlot_deleted_receipt_check" CHECK (
  ("state" = 'deleted' AND "deletedDocumentId" IS NOT NULL)
  OR ("state" <> 'deleted' AND "deletedDocumentId" IS NULL)
);
ALTER TABLE "DocumentUploadSlot" ADD CONSTRAINT "DocumentUploadSlot_deleted_receipt_fkey"
  FOREIGN KEY ("deletedDocumentId", "workspaceId") REFERENCES "DocumentDeletionJob"("documentId", "workspaceId") ON DELETE RESTRICT ON UPDATE CASCADE;
