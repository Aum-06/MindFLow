import { beforeEach, describe, expect, it, vi } from "vitest";
import type { createDatabase } from "@mindflow/database";
import { lockFencedAttempt } from "../../../src/modules/document/services/upload-attempt-service.js";
import { reconcileIncompleteUpload } from "../../../src/modules/document/services/upload-reconcile-incomplete.js";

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
  state: "reconciling",
  completionRequested: false,
  objectKey: "key",
  uploadId: "upload",
};
const updateAttempt = vi.fn();
const updateSlot = vi.fn();
const tx = {
  documentUploadAttempt: { update: updateAttempt },
  documentUploadSlot: { update: updateSlot },
};
const database = {
  $transaction: async (fn: (value: typeof tx) => unknown) => fn(tx),
} as unknown as ReturnType<typeof createDatabase>;

describe("incomplete upload reconciliation", () => {
  beforeEach(() => vi.resetAllMocks());
  const provider = () => ({ abort: vi.fn(async () => {}), isClosed: vi.fn(async () => true) });

  it("aborts a known upload and verifies closure before making the slot retryable", async () => {
    vi.mocked(lockFencedAttempt)
      .mockResolvedValueOnce(attempt as never)
      .mockResolvedValueOnce({ ...attempt, state: "cleanup" } as never);
    const storage = provider();
    storage.isClosed.mockResolvedValueOnce(false);
    expect(await reconcileIncompleteUpload(database, storage, lease)).toEqual({
      kind: "retryable",
    });
    expect(storage.abort).toHaveBeenCalledWith("key", "upload");
    expect(storage.isClosed).toHaveBeenCalledWith("key", "upload");
    expect(updateSlot).toHaveBeenCalledOnce();
  });

  it("does not close a completion intent or a still-open provider upload", async () => {
    const storage = provider();
    vi.mocked(lockFencedAttempt).mockResolvedValueOnce({
      ...attempt,
      completionRequested: true,
    } as never);
    expect((await reconcileIncompleteUpload(database, storage, lease)).kind).toBe("lease_lost");
    expect(storage.abort).not.toHaveBeenCalled();
    vi.mocked(lockFencedAttempt).mockResolvedValueOnce(attempt as never);
    storage.isClosed.mockResolvedValueOnce(false).mockResolvedValueOnce(false);
    expect((await reconcileIncompleteUpload(database, storage, lease)).kind).toBe("pending");
    expect(updateSlot).not.toHaveBeenCalled();
  });

  it("does not settle an ambiguous abort or a lost fence", async () => {
    const storage = provider();
    vi.mocked(lockFencedAttempt).mockResolvedValueOnce(attempt as never);
    storage.isClosed.mockResolvedValueOnce(false);
    storage.abort.mockRejectedValueOnce(new Error("uncertain"));
    await expect(reconcileIncompleteUpload(database, storage, lease)).rejects.toThrow("uncertain");
    expect(updateSlot).not.toHaveBeenCalled();
    vi.mocked(lockFencedAttempt)
      .mockResolvedValueOnce(attempt as never)
      .mockResolvedValueOnce(null);
    expect((await reconcileIncompleteUpload(database, storage, lease)).kind).toBe("lease_lost");
    expect(updateSlot).not.toHaveBeenCalled();
  });

  it("settles a previously aborted or lifecycle-expired upload without aborting again", async () => {
    const storage = provider();
    vi.mocked(lockFencedAttempt)
      .mockResolvedValueOnce({ ...attempt, state: "cleanup" } as never)
      .mockResolvedValueOnce({ ...attempt, state: "cleanup" } as never);
    expect((await reconcileIncompleteUpload(database, storage, lease)).kind).toBe("retryable");
    expect(storage.abort).not.toHaveBeenCalled();
  });

  it("can retry after abort succeeds but the closure check is uncertain", async () => {
    const storage = provider();
    vi.mocked(lockFencedAttempt).mockResolvedValueOnce(attempt as never);
    storage.isClosed.mockResolvedValueOnce(false).mockRejectedValueOnce(new Error("uncertain"));
    await expect(reconcileIncompleteUpload(database, storage, lease)).rejects.toThrow("uncertain");
    expect(updateSlot).not.toHaveBeenCalled();

    vi.mocked(lockFencedAttempt)
      .mockResolvedValueOnce({ ...attempt, state: "cleanup" } as never)
      .mockResolvedValueOnce({ ...attempt, state: "cleanup" } as never);
    expect((await reconcileIncompleteUpload(database, storage, lease)).kind).toBe("retryable");
    expect(storage.abort).toHaveBeenCalledTimes(1);
  });

  it("settles an unknown initiation without contacting the provider", async () => {
    const storage = provider();
    vi.mocked(lockFencedAttempt)
      .mockResolvedValueOnce({ ...attempt, uploadId: null } as never)
      .mockResolvedValueOnce({ ...attempt, state: "cleanup", uploadId: null } as never);
    expect((await reconcileIncompleteUpload(database, storage, lease)).kind).toBe("retryable");
    expect(storage.abort).not.toHaveBeenCalled();
  });
});
