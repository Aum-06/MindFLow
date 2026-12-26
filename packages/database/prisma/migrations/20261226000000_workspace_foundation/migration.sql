CREATE TYPE "WorkspaceRole" AS ENUM ('Owner', 'Admin', 'Member', 'Viewer');

CREATE TABLE "Workspace" (
  "id" UUID NOT NULL,
  "name" TEXT NOT NULL,
  "description" TEXT,
  "settings" JSONB NOT NULL DEFAULT '{}',
  "ownerId" UUID NOT NULL,
  "ownerRole" "WorkspaceRole" NOT NULL DEFAULT 'Owner',
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "Workspace_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "Workspace_ownerRole_check" CHECK ("ownerRole" = 'Owner'),
  CONSTRAINT "Workspace_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "WorkspaceMembership" (
  "workspaceId" UUID NOT NULL,
  "userId" UUID NOT NULL,
  "role" "WorkspaceRole" NOT NULL,
  CONSTRAINT "WorkspaceMembership_pkey" PRIMARY KEY ("workspaceId", "userId"),
  CONSTRAINT "WorkspaceMembership_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "WorkspaceMembership_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "WorkspaceMembership_workspaceId_userId_role_key" ON "WorkspaceMembership"("workspaceId", "userId", "role");
CREATE UNIQUE INDEX "WorkspaceMembership_one_owner" ON "WorkspaceMembership"("workspaceId") WHERE "role" = 'Owner';
CREATE INDEX "WorkspaceMembership_userId_idx" ON "WorkspaceMembership"("userId");
ALTER TABLE "Workspace" ADD CONSTRAINT "Workspace_owner_membership_fkey"
  FOREIGN KEY ("id", "ownerId", "ownerRole") REFERENCES "WorkspaceMembership"("workspaceId", "userId", "role")
  DEFERRABLE INITIALLY DEFERRED;
