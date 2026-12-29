-- Run only against an isolated migrated test database. All fixtures roll back.
BEGIN;

-- The retained watermark must not move backward if the wall clock does.
UPDATE "UploadClock" SET "highWater" = clock_timestamp() + INTERVAL '31 days' WHERE id = 1;
UPDATE "UploadClock" SET "highWater" = GREATEST("highWater", clock_timestamp()) WHERE id = 1;
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM "UploadClock" WHERE id = 1 AND "highWater" > clock_timestamp() + INTERVAL '30 days') THEN
    RAISE EXCEPTION 'upload clock watermark moved backward';
  END IF;
END $$;

INSERT INTO "User" (id, email, "updatedAt") VALUES
  ('00000000-0000-4000-8000-000000000001', 'upload-owner@example.test', NOW()),
  ('00000000-0000-4000-8000-000000000002', 'upload-other@example.test', NOW());
INSERT INTO "Workspace" (id, name, "ownerId") VALUES
  ('00000000-0000-4000-8000-000000000003', 'Upload test', '00000000-0000-4000-8000-000000000001');
INSERT INTO "WorkspaceMembership" ("workspaceId", "userId", role) VALUES
  ('00000000-0000-4000-8000-000000000003', '00000000-0000-4000-8000-000000000001', 'Owner');
INSERT INTO "Session" (id, "userId", "lastActivityAt", "expiresAt") VALUES
  ('00000000-0000-4000-8000-000000000004', '00000000-0000-4000-8000-000000000001', NOW(), NOW() + INTERVAL '1 day'),
  ('00000000-0000-4000-8000-000000000005', '00000000-0000-4000-8000-000000000002', NOW(), NOW() + INTERVAL '1 day');

INSERT INTO "DocumentUploadBatch" (id, "workspaceId", "uploaderId", "idempotencyKey", "manifestHash", "expiresAt")
VALUES ('00000000-0000-4000-8000-000000000006', '00000000-0000-4000-8000-000000000003', '00000000-0000-4000-8000-000000000001', 'key', repeat('a', 64), NOW());
INSERT INTO "DocumentUploadSlot" (id, "batchId", "workspaceId", "uploaderId", position, "displayName", "declaredSize")
VALUES ('00000000-0000-4000-8000-000000000007', '00000000-0000-4000-8000-000000000006', '00000000-0000-4000-8000-000000000003', '00000000-0000-4000-8000-000000000001', 0, 'file.txt', 1);
UPDATE "DocumentUploadSlot" SET "contentHash" = repeat('a', 64) WHERE id = '00000000-0000-4000-8000-000000000007';
DO $$
BEGIN
  BEGIN
    INSERT INTO "DocumentUploadAttempt" (id, "slotId", "uploaderId", "sessionId", "objectKey", "updatedAt")
    VALUES ('00000000-0000-4000-8000-000000000008', '00000000-0000-4000-8000-000000000007', '00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000005', 'test-key-a', NOW());
    RAISE EXCEPTION 'cross-user session was accepted';
  EXCEPTION WHEN foreign_key_violation THEN NULL;
  END;
END $$;
INSERT INTO "DocumentUploadAttempt" (id, "slotId", "uploaderId", "sessionId", "objectKey", "updatedAt")
VALUES ('00000000-0000-4000-8000-000000000008', '00000000-0000-4000-8000-000000000007', '00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000004', 'test-key-a', NOW());

DO $$
BEGIN
  BEGIN
    INSERT INTO "DocumentUploadAttempt" (id, "slotId", "uploaderId", "sessionId", "objectKey", "updatedAt")
    VALUES ('00000000-0000-4000-8000-000000000009', '00000000-0000-4000-8000-000000000007', '00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000004', 'test-key-b', NOW());
    RAISE EXCEPTION 'concurrent active attempt was accepted';
  EXCEPTION WHEN unique_violation THEN NULL;
  END;
  BEGIN
    UPDATE "DocumentUploadAttempt" SET "completionRequested" = true
    WHERE id = '00000000-0000-4000-8000-000000000008';
    RAISE EXCEPTION 'incomplete completion intent was accepted';
  EXCEPTION WHEN check_violation THEN NULL;
  END;
  BEGIN
    UPDATE "DocumentUploadSlot" SET position = 10 WHERE id = '00000000-0000-4000-8000-000000000007';
    RAISE EXCEPTION 'eleventh slot was accepted';
  EXCEPTION WHEN check_violation THEN NULL;
  END;
END $$;

INSERT INTO "Document" (id, "workspaceId", "uploaderId", "displayName", "sourceType", "byteSize", "objectKey", "updatedAt") VALUES
  ('00000000-0000-4000-8000-000000000010', '00000000-0000-4000-8000-000000000003', '00000000-0000-4000-8000-000000000001', 'file.txt', 'TXT', 1, 'test-key-a', NOW()),
  ('00000000-0000-4000-8000-000000000011', '00000000-0000-4000-8000-000000000003', '00000000-0000-4000-8000-000000000001', 'other.txt', 'TXT', 1, 'test-key-b', NOW()),
  ('00000000-0000-4000-8000-000000000012', '00000000-0000-4000-8000-000000000003', '00000000-0000-4000-8000-000000000002', 'other-user.txt', 'TXT', 1, 'test-key-c', NOW());
DO $$
BEGIN
  BEGIN
    UPDATE "DocumentUploadSlot" SET state = 'stored', "documentId" = '00000000-0000-4000-8000-000000000010', "storedObjectKey" = 'test-key-a', "storedAttemptId" = '00000000-0000-4000-8000-000000000008', "storedAttemptState" = 'stored'
    WHERE id = '00000000-0000-4000-8000-000000000007';
    RAISE EXCEPTION 'non-stored attempt was accepted';
  EXCEPTION WHEN foreign_key_violation THEN NULL;
  END;
END $$;
UPDATE "DocumentUploadAttempt" SET state = 'transferring', "uploadId" = 'upload' WHERE id = '00000000-0000-4000-8000-000000000008';
UPDATE "DocumentUploadAttempt" SET state = 'completing', "partEtag" = 'etag', fingerprint = repeat('a', 64), "byteSize" = 1, "completionRequested" = true
WHERE id = '00000000-0000-4000-8000-000000000008';
UPDATE "DocumentUploadAttempt" SET state = 'stored' WHERE id = '00000000-0000-4000-8000-000000000008';
DO $$
BEGIN
  BEGIN
    UPDATE "DocumentUploadAttempt" SET "partEtag" = 'different' WHERE id = '00000000-0000-4000-8000-000000000008';
    RAISE EXCEPTION 'completion intent was modified';
  EXCEPTION WHEN check_violation THEN NULL;
  END;
  BEGIN
    UPDATE "DocumentUploadSlot" SET state = 'stored', "documentId" = '00000000-0000-4000-8000-000000000011', "storedObjectKey" = 'test-key-a', "storedAttemptId" = '00000000-0000-4000-8000-000000000008', "storedAttemptState" = 'stored'
    WHERE id = '00000000-0000-4000-8000-000000000007';
    RAISE EXCEPTION 'mismatched document key was accepted';
  EXCEPTION WHEN foreign_key_violation THEN NULL;
  END;
END $$;
UPDATE "DocumentUploadSlot" SET state = 'stored', "documentId" = '00000000-0000-4000-8000-000000000010', "storedObjectKey" = 'test-key-a', "storedAttemptId" = '00000000-0000-4000-8000-000000000008', "storedAttemptState" = 'stored'
WHERE id = '00000000-0000-4000-8000-000000000007';
DO $$
BEGIN
  BEGIN
    UPDATE "DocumentUploadAttempt" SET state = 'cleanup' WHERE id = '00000000-0000-4000-8000-000000000008';
    RAISE EXCEPTION 'committed attempt entered cleanup';
  EXCEPTION WHEN foreign_key_violation OR check_violation THEN NULL;
  END;
END $$;

INSERT INTO "DocumentUploadSlot" (id, "batchId", "workspaceId", "uploaderId", position, "displayName", "declaredSize")
VALUES ('00000000-0000-4000-8000-000000000013', '00000000-0000-4000-8000-000000000006', '00000000-0000-4000-8000-000000000003', '00000000-0000-4000-8000-000000000001', 1, 'other-user.txt', 1);
UPDATE "DocumentUploadSlot" SET "contentHash" = repeat('b', 64) WHERE id = '00000000-0000-4000-8000-000000000013';
INSERT INTO "DocumentUploadAttempt" (id, "slotId", "uploaderId", "sessionId", "objectKey", "updatedAt")
VALUES ('00000000-0000-4000-8000-000000000014', '00000000-0000-4000-8000-000000000013', '00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000004', 'test-key-c', NOW());
UPDATE "DocumentUploadAttempt" SET state = 'transferring', "uploadId" = 'upload2' WHERE id = '00000000-0000-4000-8000-000000000014';
UPDATE "DocumentUploadAttempt" SET state = 'completing', "partEtag" = 'etag', fingerprint = repeat('b', 64), "byteSize" = 1, "completionRequested" = true WHERE id = '00000000-0000-4000-8000-000000000014';
UPDATE "DocumentUploadAttempt" SET state = 'stored' WHERE id = '00000000-0000-4000-8000-000000000014';
DO $$
BEGIN
  BEGIN
    UPDATE "DocumentUploadSlot" SET state = 'stored', "documentId" = '00000000-0000-4000-8000-000000000012', "storedObjectKey" = 'test-key-c', "storedAttemptId" = '00000000-0000-4000-8000-000000000014', "storedAttemptState" = 'stored'
    WHERE id = '00000000-0000-4000-8000-000000000013';
    RAISE EXCEPTION 'mismatched uploader was accepted';
  EXCEPTION WHEN foreign_key_violation THEN NULL;
  END;
END $$;

INSERT INTO "DocumentUploadSlot" (id, "batchId", "workspaceId", "uploaderId", position, "displayName", "declaredSize")
VALUES ('00000000-0000-4000-8000-000000000015', '00000000-0000-4000-8000-000000000006', '00000000-0000-4000-8000-000000000003', '00000000-0000-4000-8000-000000000001', 2, 'abandoned.txt', 1);
INSERT INTO "DocumentUploadAttempt" (id, "slotId", "uploaderId", "sessionId", "objectKey", "updatedAt")
VALUES ('00000000-0000-4000-8000-000000000016', '00000000-0000-4000-8000-000000000015', '00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000004', 'test-key-d', NOW());
UPDATE "DocumentUploadAttempt" SET state = 'cleanup' WHERE id = '00000000-0000-4000-8000-000000000016';
DO $$
BEGIN
  BEGIN
    UPDATE "DocumentUploadAttempt" SET "uploadId" = 'late' WHERE id = '00000000-0000-4000-8000-000000000016';
    RAISE EXCEPTION 'late initiation was attached to cleanup';
  EXCEPTION WHEN check_violation THEN NULL;
  END;
END $$;
UPDATE "DocumentUploadAttempt" SET state = 'cleaned' WHERE id = '00000000-0000-4000-8000-000000000016';
DO $$
BEGIN
  BEGIN
    UPDATE "DocumentUploadAttempt" SET state = 'transferring', "uploadId" = 'late' WHERE id = '00000000-0000-4000-8000-000000000016';
    RAISE EXCEPTION 'cleaned attempt was revived';
  EXCEPTION WHEN check_violation THEN NULL;
  END;
END $$;

UPDATE "DocumentUploadSlot" SET state = 'pending', "documentId" = NULL, "storedObjectKey" = NULL, "storedAttemptId" = NULL, "storedAttemptState" = NULL
WHERE id = '00000000-0000-4000-8000-000000000007';
DELETE FROM "DocumentUploadAttempt" WHERE id = '00000000-0000-4000-8000-000000000008';
DELETE FROM "DocumentUploadSlot" WHERE id = '00000000-0000-4000-8000-000000000007';
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM "Document" WHERE id = '00000000-0000-4000-8000-000000000010') THEN
    RAISE EXCEPTION 'retention removed a stored document';
  END IF;
END $$;

ROLLBACK;
