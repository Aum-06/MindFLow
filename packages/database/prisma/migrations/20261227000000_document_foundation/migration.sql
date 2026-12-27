CREATE TYPE "DocumentSourceType" AS ENUM ('PDF', 'DOCX', 'TXT', 'Markdown');
CREATE TABLE "Document" (
  "id" UUID NOT NULL,
  "workspaceId" UUID NOT NULL,
  "uploaderId" UUID NOT NULL,
  "displayName" TEXT NOT NULL,
  "sourceType" "DocumentSourceType" NOT NULL,
  "byteSize" BIGINT NOT NULL CHECK ("byteSize" >= 0),
  "objectKey" TEXT NOT NULL,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "Document_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "Document_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "Document_uploaderId_fkey" FOREIGN KEY ("uploaderId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "Document_objectKey_key" ON "Document"("objectKey");
CREATE INDEX "Document_workspaceId_createdAt_id_idx" ON "Document"("workspaceId", "createdAt", "id");
CREATE INDEX "Document_uploaderId_idx" ON "Document"("uploaderId");
