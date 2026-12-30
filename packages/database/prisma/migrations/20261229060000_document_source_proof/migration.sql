CREATE TABLE "DocumentSourceProof" (
  "documentId" UUID PRIMARY KEY,
  "workspaceId" UUID NOT NULL,
  "writeId" UUID NOT NULL,
  "uploadId" TEXT NOT NULL CHECK (length("uploadId") BETWEEN 1 AND 2048),
  "partEtag" TEXT NOT NULL CHECK (length("partEtag") BETWEEN 1 AND 256),
  CONSTRAINT "DocumentSourceProof_document_scope_fkey" FOREIGN KEY ("documentId", "workspaceId") REFERENCES "Document"("id", "workspaceId") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "DocumentSourceProof_writeId_key" ON "DocumentSourceProof"("writeId");
CREATE UNIQUE INDEX "DocumentSourceProof_documentId_workspaceId_key" ON "DocumentSourceProof"("documentId", "workspaceId");

-- Preserve only identities still provably linked by the existing stored-attempt constraints.
INSERT INTO "DocumentSourceProof" ("documentId", "workspaceId", "writeId", "uploadId", "partEtag")
SELECT COALESCE(s."documentId", s."deletedDocumentId"), s."workspaceId", a.id, a."uploadId", a."partEtag"
FROM "DocumentUploadSlot" s JOIN "DocumentUploadAttempt" a ON a.id = s."storedAttemptId"
JOIN "Document" d ON d.id = COALESCE(s."documentId", s."deletedDocumentId") AND d."workspaceId" = s."workspaceId" AND d."objectKey" = a."objectKey"
WHERE s.state IN ('stored', 'deleted') AND a.state = 'stored' AND a."uploadId" IS NOT NULL AND a."partEtag" IS NOT NULL;
