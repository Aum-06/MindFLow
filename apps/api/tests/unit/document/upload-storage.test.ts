import { CompleteMultipartUploadCommand, GetObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { PassThrough, Readable } from "node:stream";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createUploadStorage } from "../../../src/modules/document/storage/upload-storage.js";

const config = {
  accountId: "account",
  accessKeyId: "access",
  secretAccessKey: "secret",
  bucket: "test",
};
const providerError = (name: string, status: number) => ({
  name,
  $metadata: { httpStatusCode: status },
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe("multipart upload storage", () => {
  it("uses conditional completion with the exact recorded upload and part", async () => {
    const send = vi.spyOn(S3Client.prototype, "send").mockResolvedValue({} as never);
    const storage = createUploadStorage(config);
    expect(await storage.complete("key", "upload-id", "etag")).toBe("committed");
    const command = send.mock.calls[0]?.[0];
    expect(command).toBeInstanceOf(CompleteMultipartUploadCommand);
    expect((command as CompleteMultipartUploadCommand).input).toMatchObject({
      UploadId: "upload-id",
      IfNoneMatch: "*",
      MultipartUpload: { Parts: [{ PartNumber: 1, ETag: "etag" }] },
    });
  });

  it("distinguishes terminal completion outcomes from uncertain provider failures", async () => {
    const send = vi.spyOn(S3Client.prototype, "send");
    const storage = createUploadStorage(config);
    send.mockRejectedValueOnce(providerError("NoSuchUpload", 404));
    expect(await storage.complete("key", "upload", "etag")).toBe("closed");
    send.mockRejectedValueOnce(providerError("PreconditionFailed", 412));
    expect(await storage.complete("key", "upload", "etag")).toBe("conflict");
    send.mockRejectedValueOnce(providerError("NoSuchBucket", 404));
    await expect(storage.complete("key", "upload", "etag")).rejects.toThrow(
      "Upload storage unavailable",
    );
    send.mockRejectedValueOnce(providerError("ObjectLockedByBucketPolicy", 409));
    await expect(storage.complete("key", "upload", "etag")).rejects.toThrow(
      "Upload storage unavailable",
    );
  });

  it("requires a specific NoSuchUpload response to confirm a multipart upload is closed", async () => {
    const send = vi.spyOn(S3Client.prototype, "send");
    const storage = createUploadStorage(config);
    send.mockResolvedValueOnce({} as never);
    expect(await storage.isClosed("key", "upload")).toBe(false);
    send.mockRejectedValueOnce(providerError("NoSuchUpload", 404));
    expect(await storage.isClosed("key", "upload")).toBe(true);
    send.mockRejectedValueOnce(providerError("NoSuchBucket", 404));
    await expect(storage.isClosed("key", "upload")).rejects.toThrow("Upload storage unavailable");
  });

  it("does not treat a missing bucket as an absent object", async () => {
    const send = vi.spyOn(S3Client.prototype, "send");
    const storage = createUploadStorage(config);
    send.mockRejectedValueOnce(providerError("NotFound", 404));
    send.mockRejectedValueOnce(providerError("NoSuchBucket", 404));
    await expect(storage.inspect("key")).rejects.toThrow("Upload storage unavailable");
    expect(send.mock.calls[1]?.[0]).toBeInstanceOf(GetObjectCommand);
    send.mockRejectedValueOnce(providerError("NotFound", 404));
    send.mockRejectedValueOnce(providerError("NoSuchKey", 404));
    expect(await storage.inspect("key")).toBeNull();
  });

  it("bounds and returns recovered object bytes", async () => {
    vi.spyOn(S3Client.prototype, "send").mockResolvedValue({
      Body: Readable.from([Buffer.from("test")]),
    } as never);
    const storage = createUploadStorage(config);
    expect((await storage.read("key")).bytes.toString()).toBe("test");
  });

  it("does not send empty or oversized multipart parts", async () => {
    const send = vi.spyOn(S3Client.prototype, "send");
    const storage = createUploadStorage(config);
    await expect(storage.uploadPart("key", "upload", Buffer.alloc(0))).rejects.toThrow(
      "Upload storage unavailable",
    );
    await expect(storage.uploadPart("key", "upload", Buffer.alloc(10_000_001))).rejects.toThrow(
      "Upload storage unavailable",
    );
    expect(send).not.toHaveBeenCalled();
  });

  it("destroys an oversized provider stream after a failed read", async () => {
    const body = Readable.from([Buffer.alloc(10_000_001)]);
    vi.spyOn(S3Client.prototype, "send").mockResolvedValue({ Body: body } as never);
    await expect(createUploadStorage(config).read("key")).rejects.toThrow(
      "Upload storage unavailable",
    );
    expect(body.destroyed).toBe(true);
  });

  it("destroys a stalled provider stream after its read timeout", async () => {
    vi.useFakeTimers();
    const body = new PassThrough();
    vi.spyOn(S3Client.prototype, "send").mockResolvedValue({ Body: body } as never);
    const failure = expect(createUploadStorage(config).read("key")).rejects.toThrow(
      "Upload storage unavailable",
    );
    await vi.advanceTimersByTimeAsync(60_001);
    await failure;
    expect(body.destroyed).toBe(true);
  });
});
