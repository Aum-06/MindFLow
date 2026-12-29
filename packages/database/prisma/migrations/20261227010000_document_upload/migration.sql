-- CreateEnum
CREATE TYPE "UploadSlotState" AS ENUM ('pending', 'uploading', 'stored', 'rejected', 'retryable', 'reconciling');

-- CreateEnum
CREATE TYPE "UploadAttemptState" AS ENUM ('initiating', 'transferring', 'completing', 'reconciling', 'cleanup', 'stored', 'cleaned');

-- Retention and admission update this singleton in their transaction. Its watermark
-- cannot move backward even if the database host's wall clock is adjusted.
CREATE TABLE "UploadClock" (
    "id" SMALLINT NOT NULL PRIMARY KEY CHECK ("id" = 1),
    "highWater" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
INSERT INTO "UploadClock" ("id") VALUES (1);

-- CreateTable
CREATE TABLE "DocumentUploadBatch" (
    "id" UUID NOT NULL,
    "workspaceId" UUID NOT NULL,
    "uploaderId" UUID NOT NULL,
    "idempotencyKey" VARCHAR(128) NOT NULL,
    "manifestHash" VARCHAR(64) NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "DocumentUploadBatch_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DocumentUploadSlot" (
    "id" UUID NOT NULL,
    "batchId" UUID NOT NULL,
    "workspaceId" UUID NOT NULL,
    "uploaderId" UUID NOT NULL,
    "position" INTEGER NOT NULL,
    "displayName" VARCHAR(255) NOT NULL,
    "declaredSize" BIGINT NOT NULL,
    "contentHash" VARCHAR(64),
    "state" "UploadSlotState" NOT NULL DEFAULT 'pending',
    "rejectionCode" VARCHAR(48),
    "documentId" UUID,
    "storedObjectKey" TEXT,
    "storedAttemptId" UUID,
    "storedAttemptState" "UploadAttemptState",

    CONSTRAINT "DocumentUploadSlot_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DocumentUploadAttempt" (
    "id" UUID NOT NULL,
    "slotId" UUID NOT NULL,
    "uploaderId" UUID NOT NULL,
    "sessionId" UUID NOT NULL,
    "objectKey" TEXT NOT NULL,
    "uploadId" TEXT,
    "partEtag" TEXT,
    "fingerprint" VARCHAR(64),
    "byteSize" BIGINT,
    "completionRequested" BOOLEAN NOT NULL DEFAULT false,
    "state" "UploadAttemptState" NOT NULL DEFAULT 'initiating',
    "leaseOwner" UUID,
    "leaseGeneration" INTEGER NOT NULL DEFAULT 0,
    "leaseExpiresAt" TIMESTAMPTZ(3),
    "nextRetryAt" TIMESTAMPTZ(3),
    "retryCount" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "DocumentUploadAttempt_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "DocumentUploadBatch_expiresAt_idx" ON "DocumentUploadBatch"("expiresAt");

-- CreateIndex
CREATE UNIQUE INDEX "DocumentUploadBatch_workspaceId_uploaderId_idempotencyKey_key" ON "DocumentUploadBatch"("workspaceId", "uploaderId", "idempotencyKey");

-- CreateIndex
CREATE UNIQUE INDEX "DocumentUploadSlot_documentId_key" ON "DocumentUploadSlot"("documentId");
CREATE UNIQUE INDEX "UploadSlot_document_scope_key" ON "DocumentUploadSlot"("documentId", "workspaceId", "uploaderId", "storedObjectKey");
CREATE UNIQUE INDEX "UploadSlot_stored_attempt_key" ON "DocumentUploadSlot"("storedAttemptId", "id", "storedObjectKey", "storedAttemptState", "contentHash");

-- CreateIndex
CREATE UNIQUE INDEX "DocumentUploadSlot_batchId_position_key" ON "DocumentUploadSlot"("batchId", "position");
CREATE UNIQUE INDEX "DocumentUploadSlot_id_uploaderId_key" ON "DocumentUploadSlot"("id", "uploaderId");

-- CreateIndex
CREATE UNIQUE INDEX "DocumentUploadAttempt_objectKey_key" ON "DocumentUploadAttempt"("objectKey");

CREATE UNIQUE INDEX "Document_id_workspaceId_uploaderId_objectKey_key" ON "Document"("id", "workspaceId", "uploaderId", "objectKey");
CREATE UNIQUE INDEX "DocumentUploadBatch_id_workspaceId_uploaderId_key" ON "DocumentUploadBatch"("id", "workspaceId", "uploaderId");
CREATE UNIQUE INDEX "UploadAttempt_stored_identity_key" ON "DocumentUploadAttempt"("id", "slotId", "objectKey", "state", "fingerprint");

CREATE UNIQUE INDEX "Session_id_userId_key" ON "Session"("id", "userId");

-- CreateIndex
CREATE INDEX "DocumentUploadAttempt_state_nextRetryAt_idx" ON "DocumentUploadAttempt"("state", "nextRetryAt");

-- CreateIndex
CREATE INDEX "DocumentUploadAttempt_slotId_idx" ON "DocumentUploadAttempt"("slotId");

-- AddForeignKey
ALTER TABLE "DocumentUploadBatch" ADD CONSTRAINT "DocumentUploadBatch_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DocumentUploadBatch" ADD CONSTRAINT "DocumentUploadBatch_uploaderId_fkey" FOREIGN KEY ("uploaderId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DocumentUploadSlot" ADD CONSTRAINT "UploadSlot_batch_scope_fkey" FOREIGN KEY ("batchId", "workspaceId", "uploaderId") REFERENCES "DocumentUploadBatch"("id", "workspaceId", "uploaderId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DocumentUploadSlot" ADD CONSTRAINT "UploadSlot_document_scope_fkey" FOREIGN KEY ("documentId", "workspaceId", "uploaderId", "storedObjectKey") REFERENCES "Document"("id", "workspaceId", "uploaderId", "objectKey") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DocumentUploadAttempt" ADD CONSTRAINT "DocumentUploadAttempt_slotId_uploaderId_fkey" FOREIGN KEY ("slotId", "uploaderId") REFERENCES "DocumentUploadSlot"("id", "uploaderId") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "DocumentUploadAttempt" ADD CONSTRAINT "DocumentUploadAttempt_sessionId_uploaderId_fkey" FOREIGN KEY ("sessionId", "uploaderId") REFERENCES "Session"("id", "userId") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "DocumentUploadSlot" ADD CONSTRAINT "DocumentUploadSlot_stored_attempt_fkey" FOREIGN KEY ("storedAttemptId", "id", "storedObjectKey", "storedAttemptState", "contentHash") REFERENCES "DocumentUploadAttempt"("id", "slotId", "objectKey", "state", "fingerprint") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Enforce limits and serialize live attempts even across application instances.
ALTER TABLE "DocumentUploadSlot" ADD CONSTRAINT "DocumentUploadSlot_position_check" CHECK ("position" BETWEEN 0 AND 9);
ALTER TABLE "DocumentUploadSlot" ADD CONSTRAINT "DocumentUploadSlot_declaredSize_check" CHECK ("declaredSize" BETWEEN 0 AND 9007199254740991);
ALTER TABLE "DocumentUploadSlot" ADD CONSTRAINT "DocumentUploadSlot_stored_document_check" CHECK (("state" = 'stored' AND "documentId" IS NOT NULL AND "storedObjectKey" IS NOT NULL AND "storedAttemptId" IS NOT NULL AND "storedAttemptState" IS NOT NULL AND "storedAttemptState" = 'stored' AND "contentHash" IS NOT NULL) OR ("state" <> 'stored' AND "documentId" IS NULL AND "storedObjectKey" IS NULL AND "storedAttemptId" IS NULL AND "storedAttemptState" IS NULL));
ALTER TABLE "DocumentUploadSlot" ADD CONSTRAINT "DocumentUploadSlot_fingerprint_check" CHECK ("contentHash" IS NULL OR "contentHash" ~ '^[0-9a-f]{64}$');
ALTER TABLE "DocumentUploadAttempt" ADD CONSTRAINT "DocumentUploadAttempt_fingerprint_check" CHECK ("fingerprint" IS NULL OR "fingerprint" ~ '^[0-9a-f]{64}$');
ALTER TABLE "DocumentUploadAttempt" ADD CONSTRAINT "DocumentUploadAttempt_byteSize_check" CHECK ("byteSize" IS NULL OR "byteSize" BETWEEN 1 AND 10000000);
ALTER TABLE "DocumentUploadAttempt" ADD CONSTRAINT "DocumentUploadAttempt_counters_check" CHECK ("leaseGeneration" >= 0 AND "retryCount" >= 0);
ALTER TABLE "DocumentUploadAttempt" ADD CONSTRAINT "DocumentUploadAttempt_completion_check" CHECK ("state" NOT IN ('completing', 'stored') OR ("uploadId" IS NOT NULL AND "partEtag" IS NOT NULL AND "fingerprint" IS NOT NULL AND "byteSize" IS NOT NULL));
ALTER TABLE "DocumentUploadAttempt" ADD CONSTRAINT "DocumentUploadAttempt_completion_intent_check" CHECK (NOT "completionRequested" OR ("uploadId" IS NOT NULL AND "partEtag" IS NOT NULL AND "fingerprint" IS NOT NULL AND "byteSize" IS NOT NULL));
ALTER TABLE "DocumentUploadAttempt" ADD CONSTRAINT "DocumentUploadAttempt_intent_state_check" CHECK ("state" NOT IN ('completing', 'stored') OR "completionRequested");
CREATE UNIQUE INDEX "DocumentUploadAttempt_one_live_per_slot" ON "DocumentUploadAttempt"("slotId") WHERE "state" <> 'cleaned';

CREATE FUNCTION "protect_upload_slot_fingerprint"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF OLD."contentHash" IS NOT NULL AND NEW."contentHash" IS DISTINCT FROM OLD."contentHash" THEN
    RAISE EXCEPTION 'upload slot fingerprint is immutable' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER "DocumentUploadSlot_protect_fingerprint" BEFORE UPDATE ON "DocumentUploadSlot" FOR EACH ROW EXECUTE FUNCTION "protect_upload_slot_fingerprint"();

CREATE FUNCTION "protect_upload_attempt_intent"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW."state" <> 'initiating' OR NEW."completionRequested" OR NEW."uploadId" IS NOT NULL
       OR NEW."partEtag" IS NOT NULL OR NEW."fingerprint" IS NOT NULL OR NEW."byteSize" IS NOT NULL THEN
      RAISE EXCEPTION 'upload attempt must start before initiation' USING ERRCODE = '23514';
    END IF;
    RETURN NEW;
  END IF;
  IF NEW."objectKey" IS DISTINCT FROM OLD."objectKey" OR NEW."slotId" IS DISTINCT FROM OLD."slotId"
     OR NEW."uploaderId" IS DISTINCT FROM OLD."uploaderId" OR NEW."sessionId" IS DISTINCT FROM OLD."sessionId"
     OR (OLD."uploadId" IS NOT NULL AND NEW."uploadId" IS DISTINCT FROM OLD."uploadId")
     OR (OLD."uploadId" IS NULL AND NEW."uploadId" IS NOT NULL AND (OLD."state" <> 'initiating' OR NEW."state" <> 'transferring'))
     OR (NOT OLD."completionRequested" AND NEW."completionRequested" AND (OLD."state" <> 'transferring' OR NEW."state" <> 'completing'))
     OR NEW."leaseGeneration" < OLD."leaseGeneration"
     OR (NEW."leaseOwner" IS DISTINCT FROM OLD."leaseOwner" AND NEW."leaseOwner" IS NOT NULL AND NEW."leaseGeneration" <= OLD."leaseGeneration")
     OR (OLD."state" = 'cleaned' AND (NEW."uploadId" IS DISTINCT FROM OLD."uploadId" OR NEW."partEtag" IS DISTINCT FROM OLD."partEtag"
         OR NEW."fingerprint" IS DISTINCT FROM OLD."fingerprint" OR NEW."byteSize" IS DISTINCT FROM OLD."byteSize" OR NEW."completionRequested" IS DISTINCT FROM OLD."completionRequested"))
     OR (OLD."completionRequested" AND (NOT NEW."completionRequested" OR NEW."partEtag" IS DISTINCT FROM OLD."partEtag"
         OR NEW."fingerprint" IS DISTINCT FROM OLD."fingerprint" OR NEW."byteSize" IS DISTINCT FROM OLD."byteSize")) THEN
    RAISE EXCEPTION 'upload attempt intent is immutable' USING ERRCODE = '23514';
  END IF;
  IF NEW."state" <> OLD."state" AND NOT (
       (OLD."state" = 'initiating' AND NEW."state" IN ('transferring', 'reconciling', 'cleanup')) OR
       (OLD."state" = 'transferring' AND NEW."state" IN ('completing', 'reconciling', 'cleanup')) OR
       (OLD."state" = 'completing' AND NEW."state" IN ('reconciling', 'cleanup', 'stored')) OR
       (OLD."state" = 'reconciling' AND NEW."state" IN ('cleanup', 'stored')) OR
       (OLD."state" = 'cleanup' AND NEW."state" = 'cleaned')
     ) THEN
    RAISE EXCEPTION 'invalid upload attempt transition' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER "DocumentUploadAttempt_protect_intent" BEFORE INSERT OR UPDATE ON "DocumentUploadAttempt" FOR EACH ROW EXECUTE FUNCTION "protect_upload_attempt_intent"();

