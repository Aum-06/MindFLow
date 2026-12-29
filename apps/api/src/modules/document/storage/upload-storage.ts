import {
  AbortMultipartUploadCommand,
  CompleteMultipartUploadCommand,
  CreateMultipartUploadCommand,
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  ListPartsCommand,
  S3Client,
  UploadPartCommand,
} from "@aws-sdk/client-s3";
import type { Readable } from "node:stream";
import { MAX_UPLOAD_BYTES, readUpload } from "../validation/read-upload.js";

export type CompletionOutcome = "committed" | "closed" | "conflict";
export type UploadStorage = {
  initiate(key: string, writeId: string): Promise<string>;
  uploadPart(key: string, uploadId: string, bytes: Buffer): Promise<string>;
  complete(key: string, uploadId: string, etag: string): Promise<CompletionOutcome>;
  abort(key: string, uploadId: string): Promise<void>;
  isClosed(key: string, uploadId: string): Promise<boolean>;
  inspect(key: string): Promise<{ writeId: string | null; size: number | null } | null>;
  read(key: string): Promise<{ bytes: Buffer; writeId: string | null }>;
  remove(key: string): Promise<void>;
};

/** Never include provider errors, keys or URLs in responses or logs. */
export class UploadStorageError extends Error {
  constructor() {
    super("Upload storage unavailable");
    this.name = "UploadStorageError";
  }
}

function isProviderError(error: unknown, name: string, status: number): boolean {
  if (!error || typeof error !== "object") return false;
  const value = error as { name?: unknown; $metadata?: { httpStatusCode?: unknown } };
  return value.name === name && value.$metadata?.httpStatusCode === status;
}

export function createUploadStorage(config: {
  accountId: string;
  accessKeyId: string;
  secretAccessKey: string;
  bucket: string;
}): UploadStorage {
  const client = new S3Client({
    region: "auto",
    endpoint: `https://${config.accountId}.r2.cloudflarestorage.com`,
    credentials: { accessKeyId: config.accessKeyId, secretAccessKey: config.secretAccessKey },
    maxAttempts: 1,
  });
  const available = () => {
    if (!config.accountId || !config.accessKeyId || !config.secretAccessKey || !config.bucket)
      throw new UploadStorageError();
  };
  const options = () => ({ abortSignal: AbortSignal.timeout(60_000) });
  return {
    async initiate(key, writeId) {
      available();
      try {
        const result = await client.send(
          new CreateMultipartUploadCommand({
            Bucket: config.bucket,
            Key: key,
            Metadata: { "write-id": writeId },
          }),
          options(),
        );
        if (!result.UploadId) throw new UploadStorageError();
        return result.UploadId;
      } catch {
        throw new UploadStorageError();
      }
    },
    async uploadPart(key, uploadId, bytes) {
      available();
      if (bytes.length === 0 || bytes.length > MAX_UPLOAD_BYTES) throw new UploadStorageError();
      try {
        const result = await client.send(
          new UploadPartCommand({
            Bucket: config.bucket,
            Key: key,
            UploadId: uploadId,
            PartNumber: 1,
            Body: bytes,
          }),
          options(),
        );
        if (!result.ETag) throw new UploadStorageError();
        return result.ETag;
      } catch {
        throw new UploadStorageError();
      }
    },
    async complete(key, uploadId, etag) {
      available();
      try {
        await client.send(
          new CompleteMultipartUploadCommand({
            Bucket: config.bucket,
            Key: key,
            UploadId: uploadId,
            IfNoneMatch: "*",
            MultipartUpload: { Parts: [{ PartNumber: 1, ETag: etag }] },
          }),
          options(),
        );
        return "committed";
      } catch (error) {
        if (isProviderError(error, "NoSuchUpload", 404)) return "closed";
        if (isProviderError(error, "PreconditionFailed", 412)) return "conflict";
        throw new UploadStorageError();
      }
    },
    async abort(key, uploadId) {
      available();
      try {
        await client.send(
          new AbortMultipartUploadCommand({ Bucket: config.bucket, Key: key, UploadId: uploadId }),
          options(),
        );
      } catch {
        throw new UploadStorageError();
      }
    },
    async isClosed(key, uploadId) {
      available();
      try {
        await client.send(
          new ListPartsCommand({
            Bucket: config.bucket,
            Key: key,
            UploadId: uploadId,
            MaxParts: 1,
          }),
          options(),
        );
        return false;
      } catch (error) {
        if (isProviderError(error, "NoSuchUpload", 404)) return true;
        throw new UploadStorageError();
      }
    },
    async inspect(key) {
      available();
      try {
        const result = await client.send(
          new HeadObjectCommand({ Bucket: config.bucket, Key: key }),
          options(),
        );
        return {
          writeId: result.Metadata?.["write-id"] ?? null,
          size: result.ContentLength ?? null,
        };
      } catch (error) {
        if (isProviderError(error, "NoSuchKey", 404)) return null;
        if (isProviderError(error, "NotFound", 404)) {
          // HEAD's generic 404 can also mean a missing bucket. GET supplies a
          // specific error code, so only NoSuchKey may settle absence.
          try {
            const result = await client.send(
              new GetObjectCommand({ Bucket: config.bucket, Key: key, Range: "bytes=0-0" }),
              options(),
            );
            if (result.Body && "destroy" in result.Body) (result.Body as Readable).destroy();
            const total = /^bytes \d+-\d+\/(\d+)$/.exec(result.ContentRange ?? "")?.[1];
            if (!total || !Number.isSafeInteger(Number(total))) throw new UploadStorageError();
            return { writeId: result.Metadata?.["write-id"] ?? null, size: Number(total) };
          } catch (getError) {
            if (isProviderError(getError, "NoSuchKey", 404)) return null;
            throw new UploadStorageError();
          }
        }
        throw new UploadStorageError();
      }
    },
    async read(key) {
      available();
      let body: Readable | undefined;
      try {
        const result = await client.send(
          new GetObjectCommand({ Bucket: config.bucket, Key: key }),
          options(),
        );
        if (!result.Body || !("on" in result.Body)) throw new UploadStorageError();
        body = result.Body as Readable;
        const bytes = await readUpload(body);
        return { bytes, writeId: result.Metadata?.["write-id"] ?? null };
      } catch {
        body?.destroy();
        throw new UploadStorageError();
      }
    },
    async remove(key) {
      available();
      try {
        await client.send(new DeleteObjectCommand({ Bucket: config.bucket, Key: key }), options());
      } catch {
        throw new UploadStorageError();
      }
    },
  };
}
