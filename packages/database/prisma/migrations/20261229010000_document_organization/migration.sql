CREATE UNIQUE INDEX "Document_id_workspaceId_key" ON "Document" ("id", "workspaceId");

CREATE TABLE "DocumentCollection" (
  "id" UUID PRIMARY KEY,
  "workspaceId" UUID NOT NULL REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "name" VARCHAR(255) NOT NULL CHECK (length(btrim("name")) > 0 AND "name" = btrim("name")),
  UNIQUE ("id", "workspaceId")
);
CREATE UNIQUE INDEX "DocumentCollection_workspace_name_ci_key" ON "DocumentCollection" ("workspaceId", lower("name"));

CREATE TABLE "DocumentTag" (
  "id" UUID PRIMARY KEY,
  "workspaceId" UUID NOT NULL REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "name" VARCHAR(255) NOT NULL CHECK (length(btrim("name")) > 0 AND "name" = btrim("name")),
  UNIQUE ("id", "workspaceId")
);
CREATE UNIQUE INDEX "DocumentTag_workspace_name_ci_key" ON "DocumentTag" ("workspaceId", lower("name"));

CREATE TABLE "DocumentCollectionMembership" (
  "workspaceId" UUID NOT NULL,
  "documentId" UUID NOT NULL,
  "collectionId" UUID NOT NULL,
  PRIMARY KEY ("workspaceId", "documentId", "collectionId"),
  FOREIGN KEY ("documentId", "workspaceId") REFERENCES "Document" ("id", "workspaceId") ON DELETE CASCADE ON UPDATE CASCADE,
  FOREIGN KEY ("collectionId", "workspaceId") REFERENCES "DocumentCollection" ("id", "workspaceId") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "DocumentCollectionMembership_workspaceId_collectionId_documentId_idx" ON "DocumentCollectionMembership" ("workspaceId", "collectionId", "documentId");

CREATE TABLE "DocumentTagMembership" (
  "workspaceId" UUID NOT NULL,
  "documentId" UUID NOT NULL,
  "tagId" UUID NOT NULL,
  PRIMARY KEY ("workspaceId", "documentId", "tagId"),
  FOREIGN KEY ("documentId", "workspaceId") REFERENCES "Document" ("id", "workspaceId") ON DELETE CASCADE ON UPDATE CASCADE,
  FOREIGN KEY ("tagId", "workspaceId") REFERENCES "DocumentTag" ("id", "workspaceId") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "DocumentTagMembership_workspaceId_tagId_documentId_idx" ON "DocumentTagMembership" ("workspaceId", "tagId", "documentId");
