import { createHash } from "node:crypto";
import { describe, expect, it, vi } from "vitest";
import {
  isVerifiedUpload,
  verifyCompletedUpload,
  type VerifiedUpload,
} from "../../../src/modules/document/services/upload-verification.js";
import { uploadGate } from "../../../src/modules/document/validation/upload-gate.js";

const expected = {
  writeId: "write",
  objectKey: "opaque",
  uploadId: "upload",
  partEtag: "etag",
  fingerprint: createHash("sha256").update("x").digest("hex"),
  size: 1,
};

describe("recovered upload verification", () => {
  it("requires matching provider identity and actual bytes", async () => {
    const storage = {
      complete: vi.fn(async () => "closed" as const),
      inspect: vi.fn(async () => ({ writeId: "write", size: 1 })),
      read: vi.fn(async () => ({ writeId: "write", bytes: Buffer.from("x") })),
    };
    const result = await verifyCompletedUpload(storage, expected);
    expect(result.kind).toBe("verified");
    if (result.kind !== "verified") throw new Error("Missing verification");
    expect(isVerifiedUpload(result.value)).toBe(true);
    expect(Object.isFrozen(result.value)).toBe(true);
    expect(isVerifiedUpload({ ...result.value } as unknown as VerifiedUpload)).toBe(false);
    expect(isVerifiedUpload(Object.create(result.value) as VerifiedUpload)).toBe(false);
    expect(storage.complete).toHaveBeenCalledWith("opaque", "upload", "etag");
  });

  it("does not verify missing, foreign, changed or corrupted objects", async () => {
    const storage = {
      complete: vi.fn(async () => "closed" as const),
      inspect: vi.fn(
        async (): Promise<{ writeId: string | null; size: number | null } | null> => null,
      ),
      read: vi.fn(async () => ({ writeId: "write", bytes: Buffer.from("x") })),
    };
    expect((await verifyCompletedUpload(storage, expected)).kind).toBe("missing");
    expect(storage.read).not.toHaveBeenCalled();
    storage.inspect.mockResolvedValueOnce({ writeId: "other", size: 1 });
    expect((await verifyCompletedUpload(storage, expected)).kind).toBe("foreign");
    storage.inspect.mockResolvedValueOnce({ writeId: "write", size: 2 });
    expect((await verifyCompletedUpload(storage, expected)).kind).toBe("mismatch");
    storage.inspect.mockResolvedValueOnce({ writeId: "write", size: 1 });
    storage.read.mockResolvedValueOnce({ writeId: "other", bytes: Buffer.from("x") });
    expect((await verifyCompletedUpload(storage, expected)).kind).toBe("foreign");
    storage.inspect.mockResolvedValueOnce({ writeId: "write", size: 1 });
    storage.read.mockResolvedValueOnce({ writeId: "write", bytes: Buffer.from("y") });
    expect((await verifyCompletedUpload(storage, expected)).kind).toBe("mismatch");
  });

  it("shares the global transfer limit and releases its permit on failure", async () => {
    const first = uploadGate.tryAcquire();
    const second = uploadGate.tryAcquire();
    const storage = {
      complete: vi.fn(async () => "closed" as const),
      inspect: vi.fn(async () => {
        throw new Error("unavailable");
      }),
      read: vi.fn(),
    };
    try {
      expect((await verifyCompletedUpload(storage, expected)).kind).toBe("busy");
    } finally {
      first?.();
      second?.();
    }
    await expect(verifyCompletedUpload(storage, expected)).rejects.toThrow("unavailable");
    const permit = uploadGate.tryAcquire();
    expect(permit).not.toBeNull();
    permit?.();
  });

  it("does not inspect or verify an object after an uncertain completion", async () => {
    const storage = {
      complete: vi.fn(async (): Promise<"committed"> => {
        throw new Error("uncertain");
      }),
      inspect: vi.fn(),
      read: vi.fn(),
    };
    await expect(verifyCompletedUpload(storage, expected)).rejects.toThrow("uncertain");
    expect(storage.inspect).not.toHaveBeenCalled();
    expect(storage.read).not.toHaveBeenCalled();
  });

  it("leaves a precondition conflict unresolved without inspecting the object", async () => {
    const storage = {
      complete: vi.fn(async () => "conflict" as const),
      inspect: vi.fn(),
      read: vi.fn(),
    };
    expect((await verifyCompletedUpload(storage, expected)).kind).toBe("conflict");
    expect(storage.inspect).not.toHaveBeenCalled();
    expect(storage.read).not.toHaveBeenCalled();
  });

  it("binds verification to the original tuple even if the caller mutates its input", async () => {
    let release!: () => void;
    const held = new Promise<void>((resolve) => {
      release = resolve;
    });
    const input = { ...expected };
    const storage = {
      complete: vi.fn(async () => {
        await held;
        return "closed" as const;
      }),
      inspect: vi.fn(async () => ({ writeId: "write", size: 1 })),
      read: vi.fn(async () => ({ writeId: "write", bytes: Buffer.from("x") })),
    };
    const pending = verifyCompletedUpload(storage, input);
    input.objectKey = "different";
    input.uploadId = "different-upload";
    input.partEtag = "different-etag";
    release();
    const result = await pending;
    expect(result.kind).toBe("verified");
    if (result.kind !== "verified") throw new Error("Missing verification");
    expect(result.value).toMatchObject(expected);
    expect(storage.complete).toHaveBeenCalledWith("opaque", "upload", "etag");
    expect(storage.inspect).toHaveBeenCalledWith("opaque");
    expect(storage.read).toHaveBeenCalledWith("opaque");
  });

  it("allows two transfers to hand off their permits before parallel verification", async () => {
    const first = uploadGate.tryAcquire();
    const second = uploadGate.tryAcquire();
    const storage = {
      complete: vi.fn(async () => "closed" as const),
      inspect: vi.fn(async () => ({ writeId: "write", size: 1 })),
      read: vi.fn(async () => ({ writeId: "write", bytes: Buffer.from("x") })),
    };
    try {
      expect((await verifyCompletedUpload(storage, expected)).kind).toBe("busy");
      expect((await verifyCompletedUpload(storage, expected)).kind).toBe("busy");
    } finally {
      first?.();
      second?.();
    }
    const results = await Promise.all([
      verifyCompletedUpload(storage, expected),
      verifyCompletedUpload(storage, expected),
    ]);
    expect(results.map((result) => result.kind)).toEqual(["verified", "verified"]);
  });
});
