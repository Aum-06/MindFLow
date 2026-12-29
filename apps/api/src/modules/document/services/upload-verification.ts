import { createHash } from "node:crypto";
import type { UploadStorage } from "../storage/upload-storage.js";
import { uploadGate } from "../validation/upload-gate.js";
import { MAX_UPLOAD_BYTES } from "../validation/read-upload.js";

const verifiedBrand: unique symbol = Symbol("verified upload");
const verifiedValues = new WeakSet<object>();
export type VerifiedUpload = {
  readonly [verifiedBrand]: true;
  readonly writeId: string;
  readonly objectKey: string;
  readonly uploadId: string;
  readonly partEtag: string;
  readonly fingerprint: string;
  readonly size: number;
};

export function isVerifiedUpload(value: VerifiedUpload): boolean {
  return typeof value === "object" && value !== null && verifiedValues.has(value);
}

/** Caller must release its transfer permit and input buffer before invoking this function. */
export async function verifyCompletedUpload(
  storage: Pick<UploadStorage, "complete" | "inspect" | "read">,
  expected: {
    writeId: string;
    objectKey: string;
    uploadId: string;
    partEtag: string;
    fingerprint: string;
    size: number;
  },
): Promise<
  | { kind: "verified"; value: VerifiedUpload }
  | { kind: "busy" | "conflict" | "missing" | "foreign" | "mismatch" }
> {
  // Bind the complete/read sequence to one tuple even if the caller mutates its input.
  const snapshot = Object.freeze({ ...expected });
  if (
    !snapshot.writeId ||
    !snapshot.objectKey ||
    !snapshot.uploadId ||
    !snapshot.partEtag ||
    !/^[0-9a-f]{64}$/.test(snapshot.fingerprint) ||
    !Number.isSafeInteger(snapshot.size) ||
    snapshot.size < 1 ||
    snapshot.size > MAX_UPLOAD_BYTES
  )
    throw new Error("Invalid upload verification request");
  const release = uploadGate.tryAcquire();
  if (!release) return { kind: "busy" };
  try {
    // A precondition conflict does not prove that this multipart upload is closed.
    const outcome = await storage.complete(
      snapshot.objectKey,
      snapshot.uploadId,
      snapshot.partEtag,
    );
    if (outcome === "conflict") return { kind: "conflict" };
    if (outcome !== "committed" && outcome !== "closed")
      throw new Error("Provider outcome is not terminal");
    const metadata = await storage.inspect(snapshot.objectKey);
    if (!metadata) return { kind: "missing" };
    if (metadata.writeId !== snapshot.writeId) return { kind: "foreign" };
    if (metadata.size !== snapshot.size) return { kind: "mismatch" };
    const result = await storage.read(snapshot.objectKey);
    if (result.writeId !== snapshot.writeId) return { kind: "foreign" };
    if (
      result.bytes.length !== snapshot.size ||
      createHash("sha256").update(result.bytes).digest("hex") !== snapshot.fingerprint
    )
      return { kind: "mismatch" };
    const value = { ...snapshot };
    Object.defineProperty(value, verifiedBrand, { value: true });
    verifiedValues.add(value);
    return { kind: "verified", value: Object.freeze(value) as VerifiedUpload };
  } finally {
    release();
  }
}
