-- Retention removes attempts and slots together after expiry. Deferring this
-- reference lets terminal deleted slots remain deleted until their removal.
ALTER TABLE "DocumentUploadSlot" DROP CONSTRAINT "DocumentUploadSlot_stored_attempt_fkey";
ALTER TABLE "DocumentUploadSlot" ADD CONSTRAINT "DocumentUploadSlot_stored_attempt_fkey"
  FOREIGN KEY ("storedAttemptId", "id", "storedObjectKey", "storedAttemptState", "contentHash")
  REFERENCES "DocumentUploadAttempt" ("id", "slotId", "objectKey", "state", "fingerprint")
  ON DELETE NO ACTION ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;
