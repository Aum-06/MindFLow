import { createHash } from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { createDatabase } from "@mindflow/database";
import type { UploadStorage } from "../../../src/modules/document/storage/upload-storage.js";
import { createUploadAttemptService } from "../../../src/modules/document/services/upload-attempt-service.js";
import { finalizeUpload } from "../../../src/modules/document/services/upload-finalize-service.js";
import { reconcileCompletion } from "../../../src/modules/document/services/upload-reconcile-completion.js";

vi.mock("../../../src/modules/document/services/upload-attempt-service.js", () => ({
  createUploadAttemptService: vi.fn(),
}));
vi.mock("../../../src/modules/document/services/upload-finalize-service.js", () => ({
  finalizeUpload: vi.fn(),
}));

const database = {} as ReturnType<typeof createDatabase>;
const lease = {
  batchId: "batch",
  slotId: "slot",
  attemptId: "attempt",
  owner: "owner",
  generation: 1,
};
const intent = {
  workspaceId: "workspace",
  claims: { userId: "user", sessionId: "session" },
  expected: {
    writeId: "attempt",
    objectKey: "key",
    uploadId: "upload",
    partEtag: "etag",
    fingerprint: createHash("sha256").update("x").digest("hex"),
    size: 1,
  },
};

describe("durable completion reconciliation", () => {
  beforeEach(() => vi.resetAllMocks());
  const storage = () => ({
    complete: vi.fn(async () => "closed" as const),
    inspect: vi.fn(async () => ({ writeId: "attempt", size: 1 })),
    read: vi.fn(async () => ({ writeId: "attempt", bytes: Buffer.from("x") })),
  });
  const setIntent = (value: typeof intent | null) => {
    vi.mocked(createUploadAttemptService).mockReturnValue({
      loadCompletionIntent: vi.fn(async () => value),
    } as unknown as ReturnType<typeof createUploadAttemptService>);
  };

  it("never contacts storage without a live recorded completion intent", async () => {
    setIntent(null);
    const provider = storage();
    expect(
      (await reconcileCompletion(database, provider as unknown as UploadStorage, lease)).kind,
    ).toBe("lease_lost");
    expect(provider.complete).not.toHaveBeenCalled();
    expect(finalizeUpload).not.toHaveBeenCalled();
  });

  it("finalizes only after the exact recorded tuple and bytes are verified", async () => {
    setIntent(intent);
    const provider = storage();
    vi.mocked(finalizeUpload).mockResolvedValue({
      kind: "stored",
      documentId: "00000000-0000-4000-8000-000000000001",
    });
    expect(
      (await reconcileCompletion(database, provider as unknown as UploadStorage, lease)).kind,
    ).toBe("stored");
    expect(provider.complete).toHaveBeenCalledWith("key", "upload", "etag");
    expect(finalizeUpload).toHaveBeenCalledOnce();
  });

  it("leaves uncertain or foreign outcomes unpublished", async () => {
    setIntent(intent);
    const provider = storage();
    provider.complete.mockRejectedValueOnce(new Error("uncertain"));
    await expect(
      reconcileCompletion(database, provider as unknown as UploadStorage, lease),
    ).rejects.toThrow("uncertain");
    expect(finalizeUpload).not.toHaveBeenCalled();
    provider.inspect.mockResolvedValueOnce({ writeId: "foreign", size: 1 });
    expect(
      (await reconcileCompletion(database, provider as unknown as UploadStorage, lease)).kind,
    ).toBe("foreign");
    expect(finalizeUpload).not.toHaveBeenCalled();
  });
});
