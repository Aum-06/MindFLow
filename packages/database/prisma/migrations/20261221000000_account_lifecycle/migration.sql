ALTER TABLE "User" ADD COLUMN "lifecycleVersion" INTEGER NOT NULL DEFAULT 0, ADD COLUMN "theme" TEXT NOT NULL DEFAULT 'system', ADD COLUMN "timezone" TEXT NOT NULL DEFAULT 'UTC';
CREATE TABLE "AccountLifecycleEvent" (
  "id" UUID NOT NULL,
  "targetId" UUID NOT NULL,
  "actor" TEXT NOT NULL,
  "action" TEXT NOT NULL,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "AccountLifecycleEvent_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "AccountLifecycleEvent_targetId_fkey" FOREIGN KEY ("targetId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX "AccountLifecycleEvent_targetId_idx" ON "AccountLifecycleEvent"("targetId");
