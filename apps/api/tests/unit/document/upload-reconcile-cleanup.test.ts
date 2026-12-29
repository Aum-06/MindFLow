import { beforeEach, describe, expect, it, vi } from "vitest";
import type { createDatabase } from "@mindflow/database";
import { lockFencedAttempt } from "../../../src/modules/document/services/upload-attempt-service.js";
import { reconcileUploadCleanup } from "../../../src/modules/document/services/upload-reconcile-cleanup.js";

vi.mock("../../../src/modules/document/services/upload-attempt-service.js", () => ({
  lockFencedAttempt: vi.fn(),
}));
const lease = {
  batchId: "batch",
  slotId: "slot",
  attemptId: "attempt",
  owner: "owner",
  generation: 1,
};
const attempt = {
  id: "attempt",
  state: "cleanup",
  completionRequested: true,
  objectKey: "key",
  uploadId: "upload",
  partEtag: "etag",
  slot: { documentId: null },
};
const findDocument = vi.fn();
const updateAttempt = vi.fn();
const updateSlot = vi.fn();
const tx = {
  document: { findUnique: findDocument },
  documentUploadAttempt: { update: updateAttempt },
  documentUploadSlot: { update: updateSlot },
};
const database = {
  $transaction: async (fn: (value: typeof tx) => unknown) => fn(tx),
} as unknown as ReturnType<typeof createDatabase>;

describe("completed upload cleanup", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    findDocument.mockResolvedValue(null);
  });
  const provider = () => ({
    complete: vi.fn(async (): Promise<"committed" | "closed" | "conflict"> => "closed"),
    inspect: vi.fn(
      async (): Promise<{ writeId: string | null; size: number | null } | null> => null,
    ),
    remove: vi.fn(async () => {}),
  });
  const fenced = () => vi.mocked(lockFencedAttempt).mockResolvedValue(attempt as never);

  it("removes only a verified owned object after terminal completion", async () => {
    fenced();
    const storage = provider();
    storage.inspect
      .mockResolvedValueOnce({ writeId: "attempt", size: 1 })
      .mockResolvedValueOnce(null);
    expect((await reconcileUploadCleanup(database, storage, lease)).kind).toBe("retryable");
    expect(storage.complete).toHaveBeenCalledWith("key", "upload", "etag");
    expect(storage.remove).toHaveBeenCalledWith("key");
    expect(updateSlot).toHaveBeenCalledOnce();
  });

  it("never removes a published, foreign, or uncertain object", async () => {
    fenced();
    const storage = provider();
    findDocument.mockResolvedValueOnce({ id: "document" });
    expect((await reconcileUploadCleanup(database, storage, lease)).kind).toBe("lease_lost");
    expect(storage.complete).not.toHaveBeenCalled();
    storage.complete.mockResolvedValueOnce("conflict");
    expect((await reconcileUploadCleanup(database, storage, lease)).kind).toBe("pending");
    storage.complete.mockResolvedValueOnce("committed");
    expect((await reconcileUploadCleanup(database, storage, lease)).kind).toBe("pending");
    expect(storage.inspect).not.toHaveBeenCalled();
    storage.inspect.mockResolvedValueOnce({ writeId: "foreign", size: 1 });
    expect((await reconcileUploadCleanup(database, storage, lease)).kind).toBe("foreign");
    expect(storage.remove).not.toHaveBeenCalled();
    expect(updateSlot).not.toHaveBeenCalled();
  });

  it("keeps the state unresolved on an ambiguous deletion and safely retries", async () => {
    fenced();
    const storage = provider();
    storage.inspect.mockResolvedValueOnce({ writeId: "attempt", size: 1 });
    storage.remove.mockRejectedValueOnce(new Error("uncertain"));
    await expect(reconcileUploadCleanup(database, storage, lease)).rejects.toThrow("uncertain");
    expect(updateSlot).not.toHaveBeenCalled();
    expect((await reconcileUploadCleanup(database, storage, lease)).kind).toBe("retryable");
    expect(storage.remove).toHaveBeenCalledTimes(1);
  });
});
